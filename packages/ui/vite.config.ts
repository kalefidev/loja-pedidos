import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  // globals: true deixa a Testing Library limpar o DOM entre os testes sozinha.
  test: { environment: 'jsdom', globals: true },
});
