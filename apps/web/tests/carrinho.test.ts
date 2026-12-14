import { describe, expect, it } from 'vitest';
import {
  adicionar,
  alterarQtd,
  quantidadeTotal,
  remover,
  totalCentavos,
  type ItemCarrinho,
} from '../src/carrinho/logica';

const vela = { produtoId: 1, slug: 'vela', nome: 'Vela', precoCentavos: 1990, estoque: 5 };
const difusor = {
  produtoId: 2,
  slug: 'difusor',
  nome: 'Difusor',
  precoCentavos: 4990,
  estoque: 10,
};

describe('carrinho', () => {
  it('adicionar o mesmo produto soma a quantidade', () => {
    let itens: ItemCarrinho[] = [];
    itens = adicionar(itens, vela);
    itens = adicionar(itens, vela, 2);
    expect(itens).toHaveLength(1);
    expect(itens[0]!.qtd).toBe(3);
  });

  it('não passa do estoque', () => {
    const itens = adicionar(adicionar([], vela, 4), vela, 4);
    expect(itens[0]!.qtd).toBe(5);
  });

  it('produto esgotado não entra', () => {
    expect(adicionar([], { ...vela, estoque: 0 })).toEqual([]);
  });

  it('remover tira só o produto pedido', () => {
    const itens = remover(adicionar(adicionar([], vela), difusor), 1);
    expect(itens.map((i) => i.produtoId)).toEqual([2]);
  });

  it('quantidade 0 remove o item', () => {
    expect(alterarQtd(adicionar([], vela), 1, 0)).toEqual([]);
  });

  it('total em centavos, inteiro', () => {
    const itens = adicionar(adicionar([], vela, 3), difusor, 2);
    // 3 × 19,90 + 2 × 49,90 = 159,50
    expect(totalCentavos(itens)).toBe(15950);
    expect(Number.isInteger(totalCentavos(itens))).toBe(true);
    expect(quantidadeTotal(itens)).toBe(5);
  });

  it('carrinho vazio soma zero', () => {
    expect(totalCentavos([])).toBe(0);
  });
});
