import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { renderizar, sessaoDe } from './renderizar';
import { servidor } from './servidor';

describe('formulário de login', () => {
  it('campos vazios mostram erro em cada campo e não chamam a API', async () => {
    const user = userEvent.setup();
    renderizar('/entrar');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(screen.getByText('Informe o e-mail.')).toBeTruthy();
    expect(screen.getByText('Informe a senha.')).toBeTruthy();
    expect(screen.getByLabelText('E-mail').getAttribute('aria-invalid')).toBe('true');
    // onUnhandledFrame: 'error' faria o teste falhar se algo fosse enviado
  });

  it('e-mail inválido', async () => {
    const user = userEvent.setup();
    renderizar('/entrar');
    await user.type(screen.getByLabelText('E-mail'), 'ana@');
    await user.type(screen.getByLabelText('Senha'), 'x');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(screen.getByText('E-mail inválido.')).toBeTruthy();
  });

  it('credenciais erradas mostram a mensagem da API', async () => {
    servidor.use(
      http.post('*/api/auth/login', () =>
        HttpResponse.json(
          { erro: { codigo: 'CREDENCIAIS_INVALIDAS', mensagem: 'E-mail ou senha incorretos' } },
          { status: 401 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderizar('/entrar');
    await user.type(screen.getByLabelText('E-mail'), 'ana@exemplo.dev');
    await user.type(screen.getByLabelText('Senha'), 'errada123');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect((await screen.findByRole('alert')).textContent).toBe('E-mail ou senha incorretos');
    expect(sessionStorage.getItem('loja.sessao')).toBeNull();
  });

  it('login certo guarda a sessão e volta para a página pedida', async () => {
    servidor.use(
      http.post('*/api/auth/login', () => HttpResponse.json(sessaoDe('cliente'))),
      http.get('*/api/pedidos', () => HttpResponse.json([])),
    );
    const user = userEvent.setup();
    renderizar('/entrar?volta=/pedidos');
    await user.type(screen.getByLabelText('E-mail'), 'ana@exemplo.dev');
    await user.type(screen.getByLabelText('Senha'), 'senha-certa');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('heading', { name: 'Meus pedidos' })).toBeTruthy();
    expect(JSON.parse(sessionStorage.getItem('loja.sessao')!).usuario.nome).toBe('Ana');
  });

  it('?volta= externo é ignorado (sem redirecionamento aberto)', async () => {
    servidor.use(
      http.post('*/api/auth/login', () => HttpResponse.json(sessaoDe('cliente'))),
      http.get('*/api/produtos', () =>
        HttpResponse.json({ itens: [], total: 0, pagina: 1, porPagina: 12 }),
      ),
    );
    const user = userEvent.setup();
    renderizar('/entrar?volta=//site-malicioso.example');
    await user.type(screen.getByLabelText('E-mail'), 'ana@exemplo.dev');
    await user.type(screen.getByLabelText('Senha'), 'senha-certa');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByRole('heading', { name: 'Velas e aromas' })).toBeTruthy();
  });
});
