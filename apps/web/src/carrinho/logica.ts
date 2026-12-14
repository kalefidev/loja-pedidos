/** Regras do carrinho como funções puras (fáceis de testar). Dinheiro sempre em centavos. */
export type ItemCarrinho = {
  produtoId: number;
  slug: string;
  nome: string;
  precoCentavos: number;
  estoque: number;
  qtd: number;
};

const MAX_POR_ITEM = 99; // mesmo limite da API

const limitar = (qtd: number, estoque: number) =>
  Math.max(0, Math.min(Math.trunc(qtd), estoque, MAX_POR_ITEM));

export function adicionar(
  itens: ItemCarrinho[],
  produto: Omit<ItemCarrinho, 'qtd'>,
  qtd = 1,
): ItemCarrinho[] {
  const atual = itens.find((i) => i.produtoId === produto.produtoId);
  if (!atual) {
    const nova = limitar(qtd, produto.estoque);
    return nova > 0 ? [...itens, { ...produto, qtd: nova }] : itens;
  }
  return itens.map((i) =>
    i.produtoId === produto.produtoId
      ? { ...i, ...produto, qtd: limitar(i.qtd + qtd, produto.estoque) }
      : i,
  );
}

export function alterarQtd(itens: ItemCarrinho[], produtoId: number, qtd: number) {
  if (qtd <= 0) return remover(itens, produtoId);
  return itens.map((i) => (i.produtoId === produtoId ? { ...i, qtd: limitar(qtd, i.estoque) } : i));
}

export const remover = (itens: ItemCarrinho[], produtoId: number) =>
  itens.filter((i) => i.produtoId !== produtoId);

export const totalCentavos = (itens: ItemCarrinho[]) =>
  itens.reduce((total, i) => total + i.precoCentavos * i.qtd, 0);

export const quantidadeTotal = (itens: ItemCarrinho[]) => itens.reduce((t, i) => t + i.qtd, 0);
