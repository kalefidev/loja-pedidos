import { defineConfig } from 'vitest/config';

try {
  process.loadEnvFile('../../.env');
} catch {
  // no CI as variáveis vêm do ambiente
}

const url = process.env.DATABASE_URL_TESTE;
if (!url) throw new Error('DATABASE_URL_TESTE não definida (veja .env.example)');
// Testes nunca tocam o banco de desenvolvimento.
process.env.DATABASE_URL = url;

export default defineConfig({
  test: {
    env: {
      DATABASE_URL: url,
      JWT_SECRET: process.env.JWT_SECRET ?? 'segredo-so-para-testes-0123456789abcdef',
    },
    globalSetup: './tests/global-setup.ts',
    fileParallelism: false,
  },
});
