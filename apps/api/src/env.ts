import { z } from 'zod';

export const env = z
  .object({
    DATABASE_URL: z.string().min(1, 'DATABASE_URL não definida (veja .env.example)'),
    PORT: z.coerce.number().int().default(3000),
  })
  .parse(process.env);
