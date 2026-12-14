-- Regras que o Prisma não expressa no schema
ALTER TABLE "produtos" ADD CONSTRAINT "produtos_estoque_nao_negativo" CHECK ("estoque" >= 0);
ALTER TABLE "produtos" ADD CONSTRAINT "produtos_preco_nao_negativo" CHECK ("precoCentavos" >= 0);
ALTER TABLE "itens_pedido" ADD CONSTRAINT "itens_pedido_qtd_positiva" CHECK ("qtd" > 0);
