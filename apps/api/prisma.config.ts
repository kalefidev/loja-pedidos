import { defineConfig, env } from 'prisma/config';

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
    url: env('DATABASE_URL'),
  },
});
