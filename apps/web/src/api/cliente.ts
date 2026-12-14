import type { DadosProduto, Pagina, Pedido, Produto, Sessao } from './tipos';

/** Erro no formato da API: { erro: { codigo, mensagem, detalhes? } }. */
export class ErroApi extends Error {
  constructor(
    public status: number,
    public codigo: string,
    mensagem: string,
    public detalhes?: unknown,
  ) {
    super(mensagem);
  }
}

// O token vive em memória (e a sessão em sessionStorage, ver auth/sessao.tsx).
let token: string | null = null;
let aoExpirar = () => {};
export const definirToken = (novo: string | null) => {
  token = novo;
};
export const aoNaoAutorizado = (fn: () => void) => {
  aoExpirar = fn;
};

type Opcoes = { metodo?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; corpo?: unknown };

export async function api<T>(caminho: string, { metodo = 'GET', corpo }: Opcoes = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (corpo !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const resp = await fetch(`${location.origin}/api${caminho}`, {
    method: metodo,
    headers,
    body: corpo === undefined ? null : JSON.stringify(corpo),
  });
  if (resp.status === 204) return undefined as T;
  const dados = await resp.json().catch(() => null);
  if (!resp.ok) {
    // Token vencido (15 min) ou inválido: encerra a sessão local.
    if (resp.status === 401 && token) aoExpirar();
    const erro = dados?.erro;
    throw new ErroApi(
      resp.status,
      erro?.codigo ?? 'ERRO',
      erro?.mensagem ?? 'Não foi possível falar com o servidor',
      erro?.detalhes,
    );
  }
  return dados as T;
}

export const authApi = {
  entrar: (email: string, senha: string) =>
    api<Sessao>('/auth/login', { metodo: 'POST', corpo: { email, senha } }),
  cadastrar: (nome: string, email: string, senha: string) =>
    api<Sessao>('/auth/cadastro', { metodo: 'POST', corpo: { nome, email, senha } }),
};

export const produtosApi = {
  listar: ({
    pagina,
    busca,
    porPagina = 12,
  }: {
    pagina: number;
    busca?: string;
    porPagina?: number;
  }) => {
    const params = new URLSearchParams({ pagina: String(pagina), porPagina: String(porPagina) });
    if (busca) params.set('busca', busca);
    return api<Pagina<Produto>>(`/produtos?${params}`);
  },
  buscar: (slug: string) => api<Produto>(`/produtos/${encodeURIComponent(slug)}`),
  criar: (dados: DadosProduto) => api<Produto>('/produtos', { metodo: 'POST', corpo: dados }),
  atualizar: (id: number, dados: Partial<DadosProduto>) =>
    api<Produto>(`/produtos/${id}`, { metodo: 'PATCH', corpo: dados }),
  desativar: (id: number) => api<void>(`/produtos/${id}`, { metodo: 'DELETE' }),
};

export const pedidosApi = {
  listar: () => api<Pedido[]>('/pedidos'),
  criar: (itens: { produtoId: number; qtd: number }[]) =>
    api<Pedido>('/pedidos', { metodo: 'POST', corpo: { itens } }),
  cancelar: (id: number) => api<Pedido>(`/pedidos/${id}/cancelar`, { metodo: 'POST' }),
};
