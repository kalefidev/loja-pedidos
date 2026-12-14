import { afterAll, afterEach, beforeAll } from 'vitest';
import { servidor } from './servidor';

// Requisição sem handler falha o teste: nada sai da máquina sem querer.
beforeAll(() => servidor.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  servidor.resetHandlers();
  sessionStorage.clear();
  localStorage.clear();
});
afterAll(() => servidor.close());
