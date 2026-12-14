import { Botao, Skeleton, formatarPreco, useToast } from '@loja/ui';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ErroApi, produtosApi } from '../api/cliente';
import { useCarrinho } from '../carrinho/carrinho';
import { useTitulo } from '../util';

export function Produto() {
  const { slug = '' } = useParams();
  const {
    data: p,
    isPending,
    error,
  } = useQuery({
    queryKey: ['produto', slug],
    queryFn: () => produtosApi.buscar(slug),
  });
  useTitulo(p?.nome ?? 'Produto');
  const [qtd, setQtd] = useState(1);
  const carrinho = useCarrinho();
  const mostrar = useToast();

  if (isPending) {
    return (
      <section className="pagina produto" aria-busy="true">
        <Skeleton altura="20rem" />
        <div className="produto__info">
          <Skeleton largura="60%" altura="2rem" />
          <Skeleton altura="4rem" />
        </div>
      </section>
    );
  }
  if (error) {
    const naoExiste = error instanceof ErroApi && error.status === 404;
    return (
      <section className="pagina">
        <h1>{naoExiste ? 'Produto não encontrado' : 'Algo deu errado'}</h1>
        <p>
          <Link to="/">Voltar ao catálogo</Link>
        </p>
      </section>
    );
  }

  const esgotado = p.estoque <= 0;
  return (
    <section className="pagina produto">
      <div className="produto__imagem cartao__imagem" aria-hidden="true">
        <span className="cartao__chama" />
      </div>
      <div className="produto__info">
        <p>
          <Link to="/">← Catálogo</Link>
        </p>
        <h1>{p.nome}</h1>
        <p className="produto__preco">{formatarPreco(p.precoCentavos)}</p>
        <p>{p.descricao}</p>
        <p className="texto-suave">{esgotado ? 'Esgotado' : `${p.estoque} em estoque`}</p>
        {!esgotado && (
          <form
            className="produto__compra"
            onSubmit={(e) => {
              e.preventDefault();
              carrinho.adicionar(
                {
                  produtoId: p.id,
                  slug: p.slug,
                  nome: p.nome,
                  precoCentavos: p.precoCentavos,
                  estoque: p.estoque,
                },
                qtd,
              );
              mostrar(`${qtd} × ${p.nome} no carrinho.`, 'sucesso');
            }}
          >
            <label htmlFor="qtd">Quantidade</label>
            <input
              id="qtd"
              type="number"
              className="campo__input campo__input--qtd"
              min={1}
              max={Math.min(p.estoque, 99)}
              value={qtd}
              onChange={(e) => setQtd(Math.max(1, Number(e.target.value) || 1))}
            />
            <Botao type="submit">Adicionar ao carrinho</Botao>
          </form>
        )}
      </div>
    </section>
  );
}
