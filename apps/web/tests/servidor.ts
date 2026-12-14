import { setupServer } from 'msw/node';

/** Rede falsa dos testes: cada teste registra as respostas que precisa com servidor.use(). */
export const servidor = setupServer();
