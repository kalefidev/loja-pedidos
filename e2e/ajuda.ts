import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';

export const ADMIN_EMAIL = 'admin@atelievela.test';

export function senhaAdmin() {
  const senha = process.env.SEED_SENHA_ADMIN;
  if (!senha) throw new Error('SEED_SENHA_ADMIN não definida (veja .env.example)');
  return senha;
}

/** Nome único por teste: cada spec cria os próprios dados e não depende do estoque do seed. */
export const nomeUnico = (prefixo: string) => `${prefixo} ${randomUUID().slice(0, 8)}`;

async function tokenAdmin(request: APIRequestContext) {
  const resp = await request.post('/api/auth/login', {
    data: { email: ADMIN_EMAIL, senha: senhaAdmin() },
  });
  expect(resp.ok()).toBeTruthy();
  return ((await resp.json()) as { token: string }).token;
}

export async function criarProduto(request: APIRequestContext, nome: string, estoque: number) {
  const token = await tokenAdmin(request);
  const resp = await request.post('/api/produtos', {
    headers: { Authorization: `Bearer ${token}` },
    data: { nome, descricao: 'Produto criado pelo teste e2e.', precoCentavos: 4990, estoque },
  });
  expect(resp.ok()).toBeTruthy();
  const produto = (await resp.json()) as { id: number };
  return {
    id: produto.id,
    mudarEstoque: async (novo: number) => {
      const r = await request.patch(`/api/produtos/${produto.id}`, {
        headers: { Authorization: `Bearer ${token}` },
        data: { estoque: novo },
      });
      expect(r.ok()).toBeTruthy();
    },
  };
}

/** Cliente novo, com senha aleatória (nada de senha fixa no repositório). */
export async function criarCliente(request: APIRequestContext) {
  const email = `cliente-${randomUUID().slice(0, 8)}@e2e.test`;
  const senha = randomUUID();
  const resp = await request.post('/api/auth/cadastro', {
    data: { nome: 'Cliente E2E', email, senha },
  });
  expect(resp.ok()).toBeTruthy();
  return { email, senha };
}

/** Preenche o formulário de login (a página /entrar já deve estar aberta). */
export async function entrar(page: Page, email: string, senha: string) {
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(senha);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('button', { name: /^Sair/ })).toBeVisible();
}

export async function adicionarDoCatalogo(page: Page, nome: string) {
  await page.goto('/');
  await page.getByLabel('Buscar produtos').fill(nome);
  await page.getByRole('button', { name: 'Buscar' }).click();
  await page.getByRole('button', { name: `Adicionar ${nome} ao carrinho` }).click();
}
