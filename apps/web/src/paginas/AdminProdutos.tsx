import { Botao, Campo, Modal, Paginacao, Skeleton, formatarPreco, useToast } from '@loja/ui';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { ErroApi, produtosApi } from '../api/cliente';
import type { DadosProduto, Produto } from '../api/tipos';
import { centavosParaReais, errosDeCampo, reaisParaCentavos, useTitulo } from '../util';

// null = modal fechado; { produto: null } = novo produto
type Edicao = { produto: Produto | null } | null;

export function AdminProdutos() {
  useTitulo('Produtos (admin)');
  const [pagina, setPagina] = useState(1);
  const [edicao, setEdicao] = useState<Edicao>(null);
  const cliente = useQueryClient();
  const mostrar = useToast();

  const { data, isPending, isError } = useQuery({
    queryKey: ['produtos', { pagina, admin: true }],
    queryFn: () => produtosApi.listar({ pagina, porPagina: 20 }),
    placeholderData: keepPreviousData,
  });

  const desativar = useMutation({
    mutationFn: produtosApi.desativar,
    onSuccess: async () => {
      await cliente.invalidateQueries({ queryKey: ['produtos'] });
      mostrar('Produto desativado.', 'info');
    },
    onError: (e) => mostrar(e.message, 'erro'),
  });

  return (
    <section className="pagina">
      <div className="pagina__topo">
        <h1>Produtos</h1>
        <Botao onClick={() => setEdicao({ produto: null })}>Novo produto</Botao>
      </div>
      {isPending ? (
        <div aria-busy="true">
          <Skeleton altura="16rem" />
        </div>
      ) : isError ? (
        <p role="alert">Não foi possível carregar os produtos.</p>
      ) : (
        <>
          <div className="tabela-rolagem" tabIndex={0} role="region" aria-label="Produtos ativos">
            <table className="tabela">
              <thead>
                <tr>
                  <th scope="col">Produto</th>
                  <th scope="col">Preço</th>
                  <th scope="col">Estoque</th>
                  <th scope="col">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.itens.map((p) => (
                  <tr key={p.id}>
                    <td>{p.nome}</td>
                    <td>{formatarPreco(p.precoCentavos)}</td>
                    <td className={p.estoque === 0 ? 'texto-perigo' : undefined}>{p.estoque}</td>
                    <td className="tabela__acoes">
                      <Botao
                        variante="secundario"
                        onClick={() => setEdicao({ produto: p })}
                        aria-label={`Editar ${p.nome}`}
                      >
                        Editar
                      </Botao>
                      <Botao
                        variante="fantasma"
                        onClick={() => desativar.mutate(p.id)}
                        aria-label={`Desativar ${p.nome}`}
                      >
                        Desativar
                      </Botao>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Paginacao
            pagina={data.pagina}
            totalPaginas={Math.ceil(data.total / data.porPagina)}
            onMudar={setPagina}
          />
        </>
      )}
      <Modal
        aberto={edicao !== null}
        titulo={edicao?.produto ? 'Editar produto' : 'Novo produto'}
        onFechar={() => setEdicao(null)}
      >
        {edicao && <FormProduto produto={edicao.produto} aoSalvar={() => setEdicao(null)} />}
      </Modal>
    </section>
  );
}

function FormProduto({ produto, aoSalvar }: { produto: Produto | null; aoSalvar: () => void }) {
  const cliente = useQueryClient();
  const mostrar = useToast();
  const [erros, setErros] = useState<Record<string, string | undefined>>({});

  const salvar = useMutation({
    mutationFn: (d: DadosProduto) =>
      produto ? produtosApi.atualizar(produto.id, d) : produtosApi.criar(d),
    onSuccess: async (p) => {
      await cliente.invalidateQueries({ queryKey: ['produtos'] });
      mostrar(`${p.nome} salvo.`, 'sucesso');
      aoSalvar();
    },
    onError: (e) => {
      if (e instanceof ErroApi && Array.isArray(e.detalhes)) setErros(errosDeCampo(e.detalhes));
      else mostrar(e.message, 'erro');
    },
  });

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const nome = String(f.get('nome') ?? '').trim();
    const descricao = String(f.get('descricao') ?? '').trim();
    const precoCentavos = reaisParaCentavos(String(f.get('preco') ?? ''));
    const estoque = Number(f.get('estoque'));
    const novos = {
      nome: nome ? undefined : 'Informe o nome.',
      precoCentavos: precoCentavos === null ? 'Use o formato 49,90.' : undefined,
      estoque:
        Number.isInteger(estoque) && estoque >= 0 ? undefined : 'Estoque inteiro, 0 ou mais.',
    };
    setErros(novos);
    if (precoCentavos === null || novos.nome || novos.estoque) return;
    salvar.mutate({ nome, descricao, precoCentavos, estoque });
  }

  return (
    <form className="formulario" noValidate onSubmit={enviar}>
      <Campo label="Nome" name="nome" defaultValue={produto?.nome} erro={erros.nome} />
      <Campo
        label="Descrição"
        name="descricao"
        defaultValue={produto?.descricao}
        erro={erros.descricao}
      />
      <Campo
        label="Preço (R$)"
        name="preco"
        inputMode="decimal"
        defaultValue={produto ? centavosParaReais(produto.precoCentavos) : ''}
        dica="Ex.: 49,90"
        erro={erros.precoCentavos}
      />
      <Campo
        label="Estoque"
        name="estoque"
        type="number"
        min={0}
        defaultValue={produto?.estoque ?? 0}
        erro={erros.estoque}
      />
      <Botao type="submit" carregando={salvar.isPending}>
        Salvar
      </Botao>
    </form>
  );
}
