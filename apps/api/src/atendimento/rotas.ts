import { createHash, timingSafeEqual } from 'node:crypto';
import { Router, type RequestHandler } from 'express';
import { prisma } from '../db.js';
import { env } from '../env.js';
import { ErroApi, validar } from '../erros.js';
import { criarPedido } from '../pedidos/criar.js';
import { consultaBody, pedidoAtendimentoBody } from './esquemas.js';

const sha256 = (texto: string) => createHash('sha256').update(texto).digest();

// Credencial de serviço: vale só para este router. Não é um JWT, então não abre nenhuma outra rota,
// e um JWT de cliente ou admin não entra aqui.
const autenticarServico: RequestHandler = (req, _res, next) => {
  const [tipo, token] = req.headers.authorization?.split(' ') ?? [];
  const hash = env.SERVICO_TOKEN_HASH;
  if (
    !hash ||
    tipo !== 'Bearer' ||
    !token ||
    !timingSafeEqual(sha256(token), Buffer.from(hash, 'hex'))
  ) {
    throw new ErroApi(401, 'TOKEN_INVALIDO', 'Token de serviço inválido');
  }
  next();
};

// Dono dos pedidos feitos pelo canal. O e-mail não passa na validação de cadastro nem de login.
const INTERNO = { nome: 'Atendimento (canal)', email: 'atendimento@interno', senhaHash: '!' };

const publico = {
  id: true,
  status: true,
  totalCentavos: true,
  criadoEm: true,
  itens: {
    orderBy: { id: 'asc' },
    select: {
      qtd: true,
      precoUnitarioCentavos: true,
      produto: { select: { nome: true, slug: true } },
    },
  },
} as const;

const MAX_FALHAS = 5;
const JANELA_MS = 15 * 60 * 1000;

/**
 * Limite de tentativas no banco (vale entre instâncias). Registra antes de conferir, para chamadas em
 * paralelo não passarem do limite; o registro sai se a consulta der certo ou já estiver travada.
 */
async function registrarTentativa(chaves: string[]) {
  const corte = new Date(Date.now() - JANELA_MS);
  await prisma.tentativaConsulta.deleteMany({ where: { criadoEm: { lt: corte } } });
  const criadas = await prisma.tentativaConsulta.createManyAndReturn({
    data: chaves.map((chave) => ({ chave })),
  });
  const desfazer = () =>
    prisma.tentativaConsulta.deleteMany({ where: { id: { in: criadas.map((t) => t.id) } } });
  const contagens = await prisma.tentativaConsulta.groupBy({
    by: ['chave'],
    where: { chave: { in: chaves }, criadoEm: { gte: corte } },
    _count: { _all: true },
  });
  if (contagens.some((c) => c._count._all > MAX_FALHAS)) {
    await desfazer();
    throw new ErroApi(429, 'MUITAS_TENTATIVAS', 'Muitas tentativas. Tente de novo mais tarde');
  }
  return desfazer;
}

export const rotasAtendimento = Router();
rotasAtendimento.use(autenticarServico);

// POST (e não GET) para o e-mail não ir parar na URL dos logs.
rotasAtendimento.post(
  '/pedidos/consulta',
  validar({ body: consultaBody }, async ({ body }, _req, res) => {
    const { pedidoId, email, origem } = body;
    const hex = (t: string) => sha256(t).toString('hex');
    const acertou = await registrarTentativa([
      `pedido:${pedidoId}`,
      `email:${hex(email)}`,
      ...(origem ? [`origem:${hex(origem)}`] : []),
    ]);

    const achado = await prisma.pedido.findUnique({
      where: { id: pedidoId },
      select: { ...publico, emailContato: true, usuario: { select: { email: true } } },
    });
    // Mesma resposta para "não existe" e "e-mail não confere": não revela quais números existem.
    if (!achado || (achado.emailContato ?? achado.usuario.email) !== email) {
      throw new ErroApi(404, 'PEDIDO_NAO_ENCONTRADO', 'Pedido não encontrado');
    }
    await acertou();
    res.json({ ...achado, emailContato: undefined, usuario: undefined });
  }),
);

async function jaGravado(chave: string, email: string) {
  const achado = await prisma.pedido.findUnique({
    where: { chaveAtendimento: chave },
    select: { ...publico, emailContato: true },
  });
  if (!achado) return null;
  const { emailContato, ...pedido } = achado;
  if (emailContato !== email) throw new ErroApi(409, 'CHAVE_EM_USO', 'Essa chave já foi usada');
  return pedido;
}

rotasAtendimento.post(
  '/pedidos',
  validar({ body: pedidoAtendimentoBody }, async ({ body }, _req, res) => {
    const { email, itens, chave } = body;
    const repetido = chave ? await jaGravado(chave, email) : null;
    if (repetido) return res.json(repetido);

    const { id: usuarioId } = await prisma.usuario.upsert({
      where: { email: INTERNO.email },
      update: { nome: INTERNO.nome },
      create: INTERNO,
    });
    try {
      const { id } = await criarPedido(usuarioId, itens, {
        emailContato: email,
        chaveAtendimento: chave,
      });
      res
        .status(201)
        .json(await prisma.pedido.findUniqueOrThrow({ where: { id }, select: publico }));
    } catch (erro) {
      // Duas confirmações ao mesmo tempo: a segunda perde a transação e devolve o pedido da primeira.
      const primeiro = chave ? await jaGravado(chave, email) : null;
      if (!primeiro) throw erro;
      res.json(primeiro);
    }
  }),
);
