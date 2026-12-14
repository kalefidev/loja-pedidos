import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import * as regras from './logica';
import type { ItemCarrinho } from './logica';

const CHAVE = 'loja.carrinho';

type ValorCarrinho = {
  itens: ItemCarrinho[];
  totalCentavos: number;
  quantidade: number;
  adicionar: (produto: Omit<ItemCarrinho, 'qtd'>, qtd?: number) => void;
  alterarQtd: (produtoId: number, qtd: number) => void;
  remover: (produtoId: number) => void;
  limpar: () => void;
};

const ContextoCarrinho = createContext<ValorCarrinho | null>(null);

function lerSalvo(): ItemCarrinho[] {
  try {
    const dados = JSON.parse(localStorage.getItem(CHAVE) ?? '[]');
    return Array.isArray(dados) ? dados : [];
  } catch {
    return [];
  }
}

/** Carrinho em Context, persistido em localStorage para sobreviver ao recarregar. */
export function CarrinhoProvider({ children }: { children: ReactNode }) {
  const [itens, setItens] = useState<ItemCarrinho[]>(lerSalvo);

  useEffect(() => {
    localStorage.setItem(CHAVE, JSON.stringify(itens));
  }, [itens]);

  const valor: ValorCarrinho = {
    itens,
    totalCentavos: regras.totalCentavos(itens),
    quantidade: regras.quantidadeTotal(itens),
    adicionar: (produto, qtd) => setItens((l) => regras.adicionar(l, produto, qtd)),
    alterarQtd: (id, qtd) => setItens((l) => regras.alterarQtd(l, id, qtd)),
    remover: (id) => setItens((l) => regras.remover(l, id)),
    limpar: () => setItens([]),
  };

  return <ContextoCarrinho.Provider value={valor}>{children}</ContextoCarrinho.Provider>;
}

export function useCarrinho() {
  const valor = useContext(ContextoCarrinho);
  if (!valor) throw new Error('useCarrinho fora do CarrinhoProvider');
  return valor;
}
