import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { prisma } from '../db.js';
import { ErroApi, validar } from '../erros.js';
import { Prisma, type Papel } from '../generated/prisma/client.js';
import { cadastroBody, loginBody } from './esquemas.js';
import { gerarToken } from './middleware.js';

// Limite simples em memória: 5 falhas por IP a cada 15 min. Some ao reiniciar
// e não é compartilhado entre instâncias (com várias, usaria Redis).
const MAX_FALHAS = 5;
const JANELA_MS = 15 * 60 * 1000;
const falhas = new Map<string, { qtd: number; desde: number }>();
export const limparTentativas = () => falhas.clear();

// Compara com um hash qualquer quando o e-mail não existe, para o tempo de
// resposta não revelar quais e-mails têm conta.
const HASH_FALSO = bcrypt.hashSync('senha-que-ninguem-usa', 10);

type UsuarioDb = { id: number; nome: string; email: string; papel: Papel };

async function sessao({ id, nome, email, papel }: UsuarioDb) {
  return { token: await gerarToken({ id, papel }), usuario: { id, nome, email, papel } };
}

export const rotasAuth = Router();

rotasAuth.post(
  '/cadastro',
  validar({ body: cadastroBody }, async ({ body }, _req, res) => {
    const usuario = await prisma.usuario
      .create({
        data: { nome: body.nome, email: body.email, senhaHash: await bcrypt.hash(body.senha, 10) },
      })
      .catch((err) => {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          throw new ErroApi(409, 'EMAIL_EM_USO', 'Já existe conta com esse e-mail');
        }
        throw err;
      });
    res.status(201).json(await sessao(usuario));
  }),
);

rotasAuth.post(
  '/login',
  validar({ body: loginBody }, async ({ body }, req, res) => {
    const chave = req.ip ?? 'desconhecido';
    const agora = Date.now();
    const registro = falhas.get(chave);
    if (registro && agora - registro.desde > JANELA_MS) falhas.delete(chave);
    if ((falhas.get(chave)?.qtd ?? 0) >= MAX_FALHAS) {
      throw new ErroApi(429, 'MUITAS_TENTATIVAS', 'Muitas tentativas. Tente de novo mais tarde');
    }

    const usuario = await prisma.usuario.findUnique({ where: { email: body.email } });
    const ok = await bcrypt.compare(body.senha, usuario?.senhaHash ?? HASH_FALSO);
    if (!usuario || !ok) {
      const atual = falhas.get(chave) ?? { qtd: 0, desde: agora };
      falhas.set(chave, { ...atual, qtd: atual.qtd + 1 });
      throw new ErroApi(401, 'CREDENCIAIS_INVALIDAS', 'E-mail ou senha incorretos');
    }
    falhas.delete(chave);
    res.json(await sessao(usuario));
  }),
);
