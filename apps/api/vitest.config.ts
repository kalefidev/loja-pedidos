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
    env: { DATABASE_URL: url },
    globalSetup: './tests/global-setup.ts',
    fileParallelism: false,
  },
});
