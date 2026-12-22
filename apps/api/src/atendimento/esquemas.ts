import { z } from 'zod';
import { email } from '../auth/esquemas.js';
import { criarPedidoBody } from '../pedidos/esquemas.js';

export const consultaBody = z.object({
  pedidoId: z.number().int().positive().max(2147483647),
  email,
  origem: z.string().max(100).optional().describe('id da conversa, para o limite de tentativas'),
});

export const pedidoAtendimentoBody = criarPedidoBody.extend({
  email,
  chave: z.string().min(1).max(500).optional().describe('repetir a chave não grava outro pedido'),
});
