import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { renderizar, sessaoDe } from './renderizar';
import { servidor } from './servidor';

const itemSalvo = {
  produtoId: 7,
  slug: 'vela-de-lavanda',
  nome: 'Vela de Lavanda',
  precoCentavos: 4990,
  estoque: 3,
  qtd: 2,
};

describe('finalizar pedido', () => {
  it('estoque insuficiente (409) mostra o produto e mantém o carrinho', async () => {
    localStorage.setItem('loja.carrinho', JSON.stringify([itemSalvo]));
    servidor.use(
      http.post('*/api/pedidos', () =>
        HttpResponse.json(
          {
            erro: {
              codigo: 'ESTOQUE_INSUFICIENTE',
              mensagem: 'Estoque insuficiente',
              detalhes: { produtoId: 7 },
            },
          },
          { status: 409 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderizar('/carrinho', { sessao: sessaoDe('cliente') });

    expect(screen.getByText('R$ 99,80', { selector: 'strong' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Finalizar pedido' }));
    const dialogo = screen.getByRole('dialog', { name: 'Confirmar pedido' });
    await user.click(within(dialogo).getByRole('button', { name: 'Confirmar pedido' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Vela de Lavanda');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(JSON.parse(localStorage.getItem('loja.carrinho')!)).toHaveLength(1);
  });
});
