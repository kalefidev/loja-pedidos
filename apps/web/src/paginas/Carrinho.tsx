import { Botao, Modal, formatarPreco, useToast } from '@loja/ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ErroApi, pedidosApi } from '../api/cliente';
import { useSessao } from '../auth/sessao';
import { useCarrinho } from '../carrinho/carrinho';
import { useTitulo } from '../util';

export function Carrinho() {
  useTitulo('Carrinho');
  const carrinho = useCarrinho();
  const { usuario } = useSessao();
  const navegar = useNavigate();
  const mostrar = useToast();
  const cliente = useQueryClient();
  const [confirmando, setConfirmando] = useState(false);
  const [erro, setErro] = useState('');

  const finalizar = useMutation({
    mutationFn: () =>
      pedidosApi.criar(carrinho.itens.map((i) => ({ produtoId: i.produtoId, qtd: i.qtd }))),
    onSuccess: async (pedido) => {
      carrinho.limpar();
      await cliente.invalidateQueries({ queryKey: ['produtos'] });
      mostrar(`Pedido #${pedido.id} criado.`, 'sucesso');
      navegar('/pedidos');
    },
    onError: (e) => {
      setConfirmando(false);
      if (e instanceof ErroApi && e.codigo === 'ESTOQUE_INSUFICIENTE') {
        const id = (e.detalhes as { produtoId?: number } | undefined)?.produtoId;
        const nome = carrinho.itens.find((i) => i.produtoId === id)?.nome ?? 'um dos produtos';
        setErro(`Não há estoque suficiente de ${nome}. Diminua a quantidade e tente de novo.`);
      } else {
        setErro(e.message);
      }
    },
  });

  if (carrinho.itens.length === 0) {
    return (
      <section className="pagina">
        <h1>Carrinho</h1>
        <p>Seu carrinho está vazio.</p>
        <p>
          <Link to="/">Ver o catálogo</Link>
        </p>
      </section>
    );
  }

  return (
    <section className="pagina">
      <h1>Carrinho</h1>
      {erro && (
        <p role="alert" className="aviso aviso--erro">
          {erro}
        </p>
      )}
      <ul className="lista-carrinho">
        {carrinho.itens.map((i) => (
          <li key={i.produtoId} className="lista-carrinho__item">
            <div>
              <Link to={`/produto/${i.slug}`} className="lista-carrinho__nome">
                {i.nome}
              </Link>
              <p className="texto-suave">{formatarPreco(i.precoCentavos)} cada</p>
            </div>
            <div>
              <label className="sr-only" htmlFor={`qtd-${i.produtoId}`}>
                Quantidade de {i.nome}
              </label>
              <input
                id={`qtd-${i.produtoId}`}
                type="number"
                className="campo__input campo__input--qtd"
                min={1}
                max={Math.min(i.estoque, 99)}
                value={i.qtd}
                onChange={(e) => carrinho.alterarQtd(i.produtoId, Number(e.target.value) || 1)}
              />
            </div>
            <p className="lista-carrinho__subtotal">{formatarPreco(i.precoCentavos * i.qtd)}</p>
            <Botao
              variante="fantasma"
              onClick={() => carrinho.remover(i.produtoId)}
              aria-label={`Remover ${i.nome}`}
            >
              Remover
            </Botao>
          </li>
        ))}
      </ul>
      <div className="resumo">
        <p className="resumo__total">
          Total <strong>{formatarPreco(carrinho.totalCentavos)}</strong>
        </p>
        {usuario ? (
          <Botao
            onClick={() => {
              setErro('');
              setConfirmando(true);
            }}
          >
            Finalizar pedido
          </Botao>
        ) : (
          <Link className="botao botao--primario" to="/entrar?volta=/carrinho">
            Entrar para finalizar
          </Link>
        )}
      </div>

      <Modal aberto={confirmando} titulo="Confirmar pedido" onFechar={() => setConfirmando(false)}>
        <p>
          {carrinho.quantidade} {carrinho.quantidade === 1 ? 'item' : 'itens'}, total de{' '}
          <strong>{formatarPreco(carrinho.totalCentavos)}</strong>. O estoque é reservado na hora.
        </p>
        <div className="acoes">
          <Botao variante="fantasma" onClick={() => setConfirmando(false)}>
            Voltar
          </Botao>
          <Botao carregando={finalizar.isPending} onClick={() => finalizar.mutate()}>
            Confirmar pedido
          </Botao>
        </div>
      </Modal>
    </section>
  );
}
