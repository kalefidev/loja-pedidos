import { gerarToken } from '../src/auth/middleware.js';
import { prisma } from '../src/db.js';
import type { Papel } from '../src/generated/prisma/client.js';

export const limparBanco = () =>
  prisma.$executeRawUnsafe(
    'TRUNCATE produtos, usuarios, pedidos, itens_pedido, tentativas_consulta RESTART IDENTITY CASCADE',
  );

export const TOKEN_SERVICO = 'token-de-servico-so-para-testes';

let seq = 0;
// Cria um usuário direto no banco e devolve o cabeçalho Authorization pronto.
export async function logar(papel: Papel = 'cliente') {
  seq += 1;
  const usuario = await prisma.usuario.create({
    data: { nome: `Teste ${seq}`, email: `teste${seq}@exemplo.test`, senhaHash: 'x', papel },
  });
  return { usuario, auth: `Bearer ${await gerarToken(usuario)}` };
}
