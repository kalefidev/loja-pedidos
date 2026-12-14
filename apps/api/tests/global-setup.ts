import { execSync } from 'node:child_process';

// Aplica as migrations no banco de teste (DATABASE_URL já aponta para ele no vitest.config.ts).
export default function setup() {
  execSync('npx prisma migrate deploy', { stdio: 'ignore' });
}
