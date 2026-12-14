import type { ReactNode } from 'react';
import { Botao } from './Botao';
import { formatarPreco } from './preco';

export type CartaoProdutoProps = {
  nome: string;
  precoCentavos: number;
  estoque: number;
  /** Envolve o nome num link (ex.: <Link> do router). */
  linkNome?: (nome: string) => ReactNode;
  onAdicionar?: () => void;
};

export function CartaoProduto({
  nome,
  precoCentavos,
  estoque,
  linkNome,
  onAdicionar,
}: CartaoProdutoProps) {
  const esgotado = estoque <= 0;
  const situacao = esgotado
    ? 'Esgotado'
    : estoque <= 5
      ? `Últimas ${estoque} unidades`
      : 'Em estoque';

  return (
    <article className="cartao">
      <div className="cartao__imagem" aria-hidden="true">
        <span className="cartao__chama" />
      </div>
      <div className="cartao__corpo">
        <h3 className="cartao__nome">{linkNome ? linkNome(nome) : nome}</h3>
        <p className="cartao__preco">{formatarPreco(precoCentavos)}</p>
        <p className={`cartao__estoque${esgotado ? ' cartao__estoque--esgotado' : ''}`}>
          {situacao}
        </p>
        {onAdicionar && (
          <Botao
            variante="secundario"
            onClick={onAdicionar}
            disabled={esgotado}
            aria-label={`Adicionar ${nome} ao carrinho`}
          >
            {esgotado ? 'Indisponível' : 'Adicionar'}
          </Botao>
        )}
      </div>
    </article>
  );
}
