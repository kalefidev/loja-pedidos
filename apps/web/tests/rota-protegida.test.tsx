import { screen } from '@testing-library/react';
import { HttpResponse, http } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { renderizar, sessaoDe } from './renderizar';
import { servidor } from './servidor';

describe('rota protegida', () => {
  it('sem sessão, /pedidos manda para o login', async () => {
    renderizar('/pedidos');
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeTruthy();
  });

  it('cliente em /admin/produtos vê acesso negado', async () => {
    renderizar('/admin/produtos', { sessao: sessaoDe('cliente') });
    expect(await screen.findByRole('heading', { name: 'Acesso negado' })).toBeTruthy();
  });

  it('admin em /admin/produtos vê a tabela', async () => {
    servidor.use(
      http.get('*/api/produtos', () =>
        HttpResponse.json({
          itens: [
            {
              id: 1,
              nome: 'Vela de Lavanda',
              slug: 'vela-de-lavanda',
              descricao: '',
              precoCentavos: 4990,
              estoque: 3,
              ativo: true,
            },
          ],
          total: 1,
          pagina: 1,
          porPagina: 20,
        }),
      ),
    );
    renderizar('/admin/produtos', { sessao: sessaoDe('admin') });
    expect(await screen.findByRole('cell', { name: 'Vela de Lavanda' })).toBeTruthy();
    expect(screen.getByRole('cell', { name: /R\$\s49,90/ })).toBeTruthy();
  });

  it('token vencido (401) encerra a sessão', async () => {
    servidor.use(
      http.get('*/api/pedidos', () =>
        HttpResponse.json(
          { erro: { codigo: 'NAO_AUTENTICADO', mensagem: 'Token inválido' } },
          { status: 401 },
        ),
      ),
    );
    renderizar('/pedidos', { sessao: sessaoDe('cliente') });
    expect(await screen.findByRole('heading', { name: 'Entrar' })).toBeTruthy();
  });
});
