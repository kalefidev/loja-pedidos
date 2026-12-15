import { expect, test } from '@playwright/test';
import { ADMIN_EMAIL, entrar, nomeUnico, senhaAdmin } from './ajuda';

test('admin cria produto e ele aparece no catálogo', async ({ page }) => {
  const nome = nomeUnico('Vela Nova');

  await page.goto('/entrar');
  await entrar(page, ADMIN_EMAIL, senhaAdmin());
  await page.getByRole('link', { name: 'Admin' }).click();

  await page.getByRole('button', { name: 'Novo produto' }).click();
  const modal = page.getByRole('dialog');
  await modal.getByLabel('Nome').fill(nome);
  await modal.getByLabel('Descrição').fill('Criada pelo painel de admin.');
  await modal.getByLabel('Preço (R$)').fill('42,50');
  await modal.getByLabel('Estoque').fill('7');
  await modal.getByRole('button', { name: 'Salvar' }).click();
  await expect(page.getByText(`${nome} salvo.`)).toBeVisible();

  await page.getByRole('link', { name: 'Catálogo' }).click();
  await page.getByLabel('Buscar produtos').fill(nome);
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(page.getByRole('heading', { name: nome })).toBeVisible();
  await expect(page.getByRole('button', { name: `Adicionar ${nome} ao carrinho` })).toBeEnabled();
});
