import { Router } from 'express';
import { autenticar, exigirPapel } from '../auth/middleware.js';
import { prisma } from '../db.js';
import { ErroApi, validar } from '../erros.js';
import type { StatusPedido } from '../generated/prisma/client.js';
import { idParams } from '../produtos/esquemas.js';
import { criarPedidoBody, statusBody } from './esquemas.js';

const comItens = {
  itens: { include: { produto: { select: { nome: true, slug: true } } } },
} as const;

const transicoes: Record<StatusPedido, StatusPedido[]> = {
  pendente: ['pago', 'cancelado'],
  pago: ['enviado', 'cancelado'],
  enviado: [],
  cancelado: [],
};

const naoEncontrado = () => new ErroApi(404, 'PEDIDO_NAO_ENCONTRADO', 'Pedido não encontrado');

// Outro cliente recebe 404 (e não 403) para não revelar que o pedido existe.
async function buscarPedido(id: number, usuario: { id: number; papel: string }) {
  const pedido = await prisma.pedido.findUnique({ where: { id } });
  if (!pedido || (usuario.papel !== 'admin' && pedido.usuarioId !== usuario.id)) {
    throw naoEncontrado();
  }
  return pedido;
}

// O UPDATE só acontece se o status ainda for `de`: duas mudanças ao mesmo tempo
// não devolvem o estoque duas vezes.
function mudarStatus(id: number, de: StatusPedido, para: StatusPedido) {
  if (!transicoes[de].includes(para)) {
    throw new ErroApi(409, 'TRANSICAO_INVALIDA', `Não dá para ir de ${de} para ${para}`);
  }
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.pedido.updateMany({
      where: { id, status: de },
      data: { status: para },
    });
    if (!count) throw new ErroApi(409, 'TRANSICAO_INVALIDA', 'O pedido mudou; tente de novo');
    if (para === 'cancelado') {
      const itens = await tx.itemPedido.findMany({ where: { pedidoId: id } });
      for (const item of itens) {
        await tx.produto.update({
          where: { id: item.produtoId },
          data: { estoque: { increment: item.qtd } },
        });
      }
    }
    return tx.pedido.findUniqueOrThrow({ where: { id }, include: comItens });
  });
}

export const rotasPedidos = Router();
rotasPedidos.use(autenticar);

rotasPedidos.post(
  '/',
  validar({ body: criarPedidoBody }, async ({ body }, req, res) => {
    // Ordem fixa por produto: dois pedidos com os mesmos itens travam as linhas
    // na mesma ordem e não entram em deadlock.
    const itens = body.itens.toSorted((a, b) => a.produtoId - b.produtoId);
    const ids = itens.map((i) => i.produtoId);

    const pedido = await prisma.$transaction(async (tx) => {
      const produtos = await tx.produto.findMany({ where: { id: { in: ids }, ativo: true } });
      const preco = new Map(produtos.map((p) => [p.id, p.precoCentavos]));
      const faltando = ids.filter((id) => !preco.has(id));
      if (faltando.length) {
        throw new ErroApi(404, 'PRODUTO_NAO_ENCONTRADO', 'Produto não encontrado', { faltando });
      }

      // A regra central: só debita se ainda houver estoque, num único UPDATE atômico.
      // 0 linhas afetadas = estoque insuficiente; o throw desfaz a transação toda.
      for (const { produtoId, qtd } of itens) {
        const { count } = await tx.produto.updateMany({
          where: { id: produtoId, estoque: { gte: qtd } },
          data: { estoque: { decrement: qtd } },
        });
        if (!count) {
          throw new ErroApi(409, 'ESTOQUE_INSUFICIENTE', 'Estoque insuficiente', { produtoId });
        }
      }

      return tx.pedido.create({
        data: {
          usuarioId: req.usuario!.id,
          totalCentavos: itens.reduce((t, i) => t + preco.get(i.produtoId)! * i.qtd, 0),
          itens: {
            create: itens.map((i) => ({ ...i, precoUnitarioCentavos: preco.get(i.produtoId)! })),
          },
        },
        include: comItens,
      });
    });
    res.status(201).json(pedido);
  }),
);

// Cliente vê os seus; admin vê todos (para acompanhar e mudar status).
rotasPedidos.get('/', async (req, res) => {
  const { id, papel } = req.usuario!;
  const pedidos = await prisma.pedido.findMany({
    where: papel === 'admin' ? {} : { usuarioId: id },
    orderBy: { id: 'desc' },
    include: comItens,
  });
  res.json(pedidos);
});

rotasPedidos.get(
  '/:id',
  validar({ params: idParams }, async ({ params }, req, res) => {
    await buscarPedido(params.id, req.usuario!);
    res.json(await prisma.pedido.findUnique({ where: { id: params.id }, include: comItens }));
  }),
);

rotasPedidos.patch(
  '/:id/status',
  exigirPapel('admin'),
  validar({ params: idParams, body: statusBody }, async ({ params, body }, req, res) => {
    const pedido = await buscarPedido(params.id, req.usuario!);
    res.json(await mudarStatus(pedido.id, pedido.status, body.status));
  }),
);

rotasPedidos.post(
  '/:id/cancelar',
  validar({ params: idParams }, async ({ params }, req, res) => {
    const pedido = await buscarPedido(params.id, req.usuario!);
    if (pedido.usuarioId !== req.usuario!.id) throw naoEncontrado();
    if (pedido.status !== 'pendente') {
      throw new ErroApi(409, 'TRANSICAO_INVALIDA', 'Só dá para cancelar pedido pendente');
    }
    res.json(await mudarStatus(pedido.id, 'pendente', 'cancelado'));
  }),
);
