import { defineConfig, devices } from '@playwright/test';

// Senha do admin do seed (SEED_SENHA_ADMIN) vem do .env local ou do ambiente no CI.
try {
  process.loadEnvFile(new URL('../.env', import.meta.url));
} catch {
  // sem .env: segue com as variáveis do ambiente
}

export default defineConfig({
  testDir: '.',
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['dot'], ['html', { open: 'never' }]] : 'dot',
  use: {
    // Padrão: o web do docker compose (nginx repassa /api para a API).
    baseURL: process.env.E2E_URL ?? 'http://localhost:8080',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
