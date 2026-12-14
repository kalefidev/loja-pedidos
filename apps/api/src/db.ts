import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from './generated/prisma/client.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL não definida (veja .env.example)');

export const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
