import { Botao, Skeleton, formatarPreco, useToast } from '@loja/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { pedidosApi } from '../api/cliente';
import type { StatusPedido } from '../api/tipos';
import { useSessao } from '../auth/sessao';
import { useTitulo } from '../util';

const rotulos: Record<StatusPedido, string> = {
  pendente: 'Pendente',
  pago: 'Pago',
  enviado: 'Enviado',
  cancelado: 'Cancelado',
};

export function Pedidos() {
  const { usuario } = useSessao();
  const admin = usuario?.papel === 'admin';
  const titulo = admin ? 'Pedidos' : 'Meus pedidos';
  useTitulo(titulo);
  const mostrar = useToast();
  const cliente = useQueryClient();
  const { data, isPending, isError } = useQuery({
    queryKey: ['pedidos'],
    queryFn: pedidosApi.listar,
  });

  const cancelar = useMutation({
    mutationFn: pedidosApi.cancelar,
    onSuccess: async (p) => {
      await cliente.invalidateQueries({ queryKey: ['pedidos'] });
      await cliente.invalidateQueries({ queryKey: ['produtos'] });
      mostrar(`Pedido #${p.id} cancelado. O estoque foi devolvido.`, 'info');
    },
    onError: (e) => mostrar(e.message, 'erro'),
  });

  return (
    <section className="pagina">
      <h1>{titulo}</h1>
      {isPending ? (
        <div aria-busy="true" className="lista-pedidos">
          <Skeleton altura="7rem" />
          <Skeleton altura="7rem" />
        </div>
      ) : isError ? (
        <p role="alert">Não foi possível carregar os pedidos.</p>
      ) : data.length === 0 ? (
        <p>
          Nenhum pedido ainda. <Link to="/">Ver o catálogo</Link>
        </p>
      ) : (
        <ul className="lista-pedidos">
          {data.map((p) => (
            <li key={p.id} className="pedido">
              <div className="pedido__topo">
                <h2>Pedido #{p.id}</h2>
                <span className={`selo selo--${p.status}`}>{rotulos[p.status]}</span>
              </div>
              <p className="texto-suave">
                {new Date(p.criadoEm).toLocaleDateString('pt-BR', { dateStyle: 'long' })}
              </p>
              <ul className="pedido__itens">
                {p.itens.map((i) => (
                  <li key={i.id}>
                    {i.qtd} × {i.produto.nome} · {formatarPreco(i.precoUnitarioCentavos)}
                  </li>
                ))}
              </ul>
              <div className="pedido__rodape">
                <strong>{formatarPreco(p.totalCentavos)}</strong>
                {p.status === 'pendente' && !admin && (
                  <Botao
                    variante="secundario"
                    carregando={cancelar.isPending && cancelar.variables === p.id}
                    onClick={() => cancelar.mutate(p.id)}
                    aria-label={`Cancelar pedido ${p.id}`}
                  >
                    Cancelar pedido
                  </Botao>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
