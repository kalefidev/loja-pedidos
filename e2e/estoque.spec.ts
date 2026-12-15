import { expect, test } from '@playwright/test';
import { adicionarDoCatalogo, criarCliente, criarProduto, entrar, nomeUnico } from './ajuda';

test('pedido de produto que esgotou mostra erro de estoque', async ({ page, request }) => {
  const nome = nomeUnico('Vela Última');
  const produto = await criarProduto(request, nome, 1);
  const cliente = await criarCliente(request);

  await page.goto('/entrar');
  await entrar(page, cliente.email, cliente.senha);
  await adicionarDoCatalogo(page, nome);

  // Outra pessoa leva a última unidade enquanto o item está no carrinho.
  await produto.mudarEstoque(0);

  await page.getByRole('link', { name: /^Carrinho/ }).click();
  await page.getByRole('button', { name: 'Finalizar pedido' }).click();
  await page.getByRole('button', { name: 'Confirmar pedido' }).click();

  await expect(
    page.getByRole('alert').filter({ hasText: 'Não há estoque suficiente' }),
  ).toContainText(nome);
  await expect(page).toHaveURL(/\/carrinho$/);
});
