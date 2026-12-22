import { z } from 'zod';

export const email = z.string().trim().toLowerCase().pipe(z.email('e-mail inválido'));

export const cadastroBody = z.object({
  nome: z.string().trim().min(1).max(120),
  email,
  // bcrypt só considera os primeiros 72 bytes
  senha: z.string().min(8, 'mínimo de 8 caracteres').max(72),
});

export const loginBody = z.object({ email, senha: z.string().min(1).max(72) });
