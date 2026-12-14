import { z } from 'zod';

export const criarPedidoBody = z.object({
  itens: z
    .array(
      z.object({
        produtoId: z.number().int().positive(),
        qtd: z.number().int().min(1).max(99),
      }),
    )
    .min(1)
    .max(50)
    .refine(
      (itens) => new Set(itens.map((i) => i.produtoId)).size === itens.length,
      'produto repetido: some as quantidades num item só',
    ),
});

export const statusBody = z.object({ status: z.enum(['pago', 'enviado', 'cancelado']) });
