import { CartaoProduto, Paginacao, Skeleton, useToast } from '@loja/ui';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { produtosApi } from '../api/cliente';
import { useCarrinho } from '../carrinho/carrinho';
import { useTitulo } from '../util';

export function Catalogo() {
  useTitulo('Catálogo');
  const [params, setParams] = useSearchParams();
  const pagina = Math.max(1, Number(params.get('pagina')) || 1);
  const busca = params.get('busca') ?? '';
  const carrinho = useCarrinho();
  const mostrar = useToast();

  const { data, isPending, isError, isPlaceholderData } = useQuery({
    queryKey: ['produtos', { pagina, busca }],
    queryFn: () => produtosApi.listar({ pagina, busca }),
    placeholderData: keepPreviousData,
  });

  function buscar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const termo = String(new FormData(e.currentTarget).get('busca') ?? '').trim();
    setParams(termo ? { busca: termo } : {});
  }

  const mudarPagina = (p: number) => {
    setParams({ ...(busca && { busca }), pagina: String(p) });
    window.scrollTo({ top: 0 });
  };

  return (
    <section className="pagina">
      <div className="pagina__topo">
        <div>
          <h1>Velas e aromas</h1>
          <p className="texto-suave">Feitas à mão, em lotes pequenos.</p>
        </div>
        <form role="search" className="busca" onSubmit={buscar}>
          <label htmlFor="busca" className="sr-only">
            Buscar produtos
          </label>
          <input
            id="busca"
            name="busca"
            type="search"
            className="campo__input"
            placeholder="Buscar por nome ou aroma"
            defaultValue={busca}
            key={busca}
          />
          <button type="submit" className="botao botao--primario">
            Buscar
          </button>
        </form>
      </div>

      {isPending ? (
        <ul className="grade" aria-busy="true" aria-label="Carregando produtos">
          {Array.from({ length: 8 }, (_, i) => (
            <li key={i} className="grade__carregando">
              <Skeleton altura="12rem" />
              <Skeleton largura="70%" altura="1.25rem" />
              <Skeleton largura="40%" />
            </li>
          ))}
        </ul>
      ) : isError ? (
        <p role="alert">Não foi possível carregar o catálogo. Tente de novo em instantes.</p>
      ) : data.itens.length === 0 ? (
        <p>Nenhum produto encontrado{busca && ` para “${busca}”`}.</p>
      ) : (
        <>
          <p className="texto-suave" aria-live="polite">
            {data.total} {data.total === 1 ? 'produto' : 'produtos'}
          </p>
          <ul className="grade" aria-busy={isPlaceholderData || undefined}>
            {data.itens.map((p) => (
              <li key={p.id}>
                <CartaoProduto
                  nome={p.nome}
                  precoCentavos={p.precoCentavos}
                  estoque={p.estoque}
                  linkNome={(nome) => <Link to={`/produto/${p.slug}`}>{nome}</Link>}
                  onAdicionar={() => {
                    carrinho.adicionar({
                      produtoId: p.id,
                      slug: p.slug,
                      nome: p.nome,
                      precoCentavos: p.precoCentavos,
                      estoque: p.estoque,
                    });
                    mostrar(`${p.nome} no carrinho.`, 'sucesso');
                  }}
                />
              </li>
            ))}
          </ul>
          <Paginacao
            pagina={data.pagina}
            totalPaginas={Math.ceil(data.total / data.porPagina)}
            onMudar={mudarPagina}
          />
        </>
      )}
    </section>
  );
}
