import { z } from 'zod';

export const slugify = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

const centavos = z.number().int('use centavos (inteiro)').min(0);

export const listarQuery = z.object({
  pagina: z.coerce.number().int().min(1).default(1),
  porPagina: z.coerce.number().int().min(1).max(50).default(12),
  busca: z.string().trim().max(100).optional(),
  ordem: z.enum(['nome', 'preco', '-preco', 'recentes']).default('nome'),
});

export const slugParams = z.object({ slug: z.string().min(1) });
export const idParams = z.object({ id: z.coerce.number().int().positive() });

export const produtoBody = z.object({
  nome: z.string().trim().min(1).max(120),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'slug: minúsculas, números e hífens')
    .optional(),
  descricao: z.string().trim().max(2000),
  precoCentavos: centavos,
  estoque: z.number().int().min(0),
  ativo: z.boolean().optional(),
});

export const produtoParcial = produtoBody
  .partial()
  .refine((d) => Object.keys(d).length > 0, 'envie ao menos um campo');
