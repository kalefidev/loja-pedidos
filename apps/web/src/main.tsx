import '@loja/ui/estilos.css';
import './app.css';
import { ToastProvider } from '@loja/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { App } from './App';
import { SessaoProvider } from './auth/sessao';
import { CarrinhoProvider } from './carrinho/carrinho';

const cliente = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={cliente}>
      <SessaoProvider>
        <CarrinhoProvider>
          <ToastProvider>
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </ToastProvider>
        </CarrinhoProvider>
      </SessaoProvider>
    </QueryClientProvider>
  </StrictMode>,
);
