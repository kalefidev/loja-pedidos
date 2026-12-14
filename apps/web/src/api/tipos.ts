export type Papel = 'cliente' | 'admin';
export type Usuario = { id: number; nome: string; email: string; papel: Papel };
export type Sessao = { token: string; usuario: Usuario };

export type Produto = {
  id: number;
  nome: string;
  slug: string;
  descricao: string;
  precoCentavos: number;
  estoque: number;
  ativo: boolean;
};
export type Pagina<T> = { itens: T[]; total: number; pagina: number; porPagina: number };
export type DadosProduto = Pick<Produto, 'nome' | 'descricao' | 'precoCentavos' | 'estoque'>;

export type StatusPedido = 'pendente' | 'pago' | 'enviado' | 'cancelado';
export type ItemPedido = {
  id: number;
  produtoId: number;
  qtd: number;
  precoUnitarioCentavos: number;
  produto: { nome: string; slug: string };
};
export type Pedido = {
  id: number;
  status: StatusPedido;
  totalCentavos: number;
  criadoEm: string;
  itens: ItemPedido[];
};
