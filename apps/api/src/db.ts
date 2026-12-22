import { PrismaPg } from '@prisma/adapter-pg';
import { env } from './env.js';
import { PrismaClient } from './generated/prisma/client.js';

export const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: env.DATABASE_URL }),
  // Campos do canal de atendimento ficam fora das respostas de cliente e admin.
  omit: { pedido: { emailContato: true, chaveAtendimento: true } },
});
