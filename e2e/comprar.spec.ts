import { expect, test } from '@playwright/test';
import { adicionarDoCatalogo, criarCliente, criarProduto, entrar, nomeUnico } from './ajuda';

test('cliente compra pelo catálogo e vê o pedido em "meus pedidos"', async ({ page, request }) => {
  const nome = nomeUnico('Vela E2E');
  await criarProduto(request, nome, 10);
  const cliente = await criarCliente(request);

  await adicionarDoCatalogo(page, nome);
  await page.getByRole('link', { name: /^Carrinho/ }).click();
  await expect(page.getByRole('link', { name: nome })).toBeVisible();

  await page.getByRole('link', { name: 'Entrar para finalizar' }).click();
  await entrar(page, cliente.email, cliente.senha);
  await expect(page).toHaveURL(/\/carrinho$/);

  await page.getByRole('button', { name: 'Finalizar pedido' }).click();
  await page.getByRole('button', { name: 'Confirmar pedido' }).click();

  await expect(page).toHaveURL(/\/pedidos$/);
  await expect(page.getByRole('heading', { name: 'Meus pedidos' })).toBeVisible();
  await expect(page.getByText(`1 × ${nome}`)).toBeVisible();
});
