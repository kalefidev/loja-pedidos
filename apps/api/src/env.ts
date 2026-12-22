import { z } from 'zod';

export const env = z
  .object({
    DATABASE_URL: z.string().min(1, 'DATABASE_URL não definida (veja .env.example)'),
    PORT: z.coerce.number().int().default(3000),
    JWT_SECRET: z.string().min(32, 'JWT_SECRET precisa de 32+ caracteres (veja .env.example)'),
    // SHA-256 (hex) do token do atendimento. Sem ele, as rotas /atendimento recusam tudo.
    SERVICO_TOKEN_HASH: z
      .string()
      .regex(/^[0-9a-f]{64}$/, 'SERVICO_TOKEN_HASH é o SHA-256 em hexadecimal')
      .optional(),
  })
  .parse(process.env);
