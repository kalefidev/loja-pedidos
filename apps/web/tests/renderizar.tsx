import { ToastProvider } from '@loja/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { Rotas } from '../src/App';
import type { Papel, Sessao } from '../src/api/tipos';
import { SessaoProvider } from '../src/auth/sessao';
import { CarrinhoProvider } from '../src/carrinho/carrinho';

export const sessaoDe = (papel: Papel): Sessao => ({
  token: 'token-falso',
  usuario: { id: 1, nome: 'Ana', email: 'ana@exemplo.dev', papel },
});

/** Renderiza as rotas reais do app numa URL, com todos os providers. */
export function renderizar(url: string, { sessao }: { sessao?: Sessao } = {}) {
  const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={cliente}>
      <SessaoProvider {...(sessao && { inicial: sessao })}>
        <CarrinhoProvider>
          <ToastProvider>
            <MemoryRouter initialEntries={[url]}>
              <Rotas />
            </MemoryRouter>
          </ToastProvider>
        </CarrinhoProvider>
      </SessaoProvider>
    </QueryClientProvider>,
  );
}
