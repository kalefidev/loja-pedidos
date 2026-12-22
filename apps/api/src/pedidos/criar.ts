import { prisma } from '../db.js';
import { ErroApi } from '../erros.js';

export const comItens = {
  itens: { include: { produto: { select: { nome: true, slug: true } } } },
} as const;

type Item = { produtoId: number; qtd: number };

/** A mesma regra de estoque para o pedido do site e o do canal de atendimento. */
export function criarPedido(
  usuarioId: number,
  pedidos: Item[],
  atendimento: { emailContato?: string; chaveAtendimento?: string } = {},
) {
  // Ordem fixa por produto: dois pedidos com os mesmos itens travam as linhas
  // na mesma ordem e não entram em deadlock.
  const itens = pedidos.toSorted((a, b) => a.produtoId - b.produtoId);
  const ids = itens.map((i) => i.produtoId);

  return prisma.$transaction(async (tx) => {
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
        usuarioId,
        ...atendimento,
        totalCentavos: itens.reduce((t, i) => t + preco.get(i.produtoId)! * i.qtd, 0),
        itens: {
          create: itens.map((i) => ({ ...i, precoUnitarioCentavos: preco.get(i.produtoId)! })),
        },
      },
      include: comItens,
    });
  });
}
