import { defineConfig } from 'prisma/config';

// O Prisma 7 não lê o .env sozinho: usa o loader nativo do Node (o arquivo é opcional, no CI vem do ambiente).
try {
  process.loadEnvFile('../../.env');
} catch {
  // sem .env: segue com as variáveis do ambiente
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    // process.env (e não env()) para o `prisma generate` rodar sem banco, ex.: no build da imagem Docker.
    url: process.env.DATABASE_URL ?? '',
  },
});
