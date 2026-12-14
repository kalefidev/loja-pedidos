import bcrypt from 'bcryptjs';
import { prisma } from '../src/db.js';

// Dados fictícios do Ateliê Vela. Idempotente: pode rodar quantas vezes quiser.
const produtos = [
  [
    'Vela Lavanda do Campo',
    'Cera de soja com óleo essencial de lavanda. 180 g, queima de 40 h.',
    5990,
    25,
  ],
  ['Vela Alecrim e Limão', 'Notas cítricas e herbais para a cozinha. 180 g.', 5490, 18],
  ['Vela Baunilha Tostada', 'Doce e aconchegante, com pavio de madeira. 220 g.', 6990, 12],
  ['Vela Café da Manhã', 'Café torrado e canela. 180 g.', 5790, 20],
  ['Vela Brisa do Mar', 'Sal marinho e algas, para o banheiro. 180 g.', 5490, 15],
  ['Vela Figo e Cedro', 'Amadeirada e frutada. Pote de vidro reutilizável, 300 g.', 8990, 8],
  ['Vela Chá Branco', 'Leve e limpa, para o quarto. 180 g.', 5290, 30],
  ['Vela Cravo e Laranja', 'Edição de inverno, especiada. 220 g.', 6490, 10],
  ['Difusor Bambu', 'Difusor de varetas com fragrância de bambu. 250 ml.', 7490, 14],
  ['Difusor Flor de Algodão', 'Difusor de varetas, aroma suave. 250 ml.', 7490, 9],
  ['Home Spray Eucalipto', 'Spray de ambiente e tecidos. 200 ml.', 3990, 40],
  ['Kit Degustação', 'Três velas de 80 g: lavanda, baunilha e chá branco.', 9990, 5],
] as const;

function slugify(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function senha(nome: string) {
  const valor = process.env[nome];
  if (!valor) throw new Error(`${nome} não definida no .env`);
  return bcrypt.hash(valor, 10);
}

const usuarios = [
  {
    nome: 'Admin do Ateliê',
    email: 'admin@atelievela.test',
    papel: 'admin',
    env: 'SEED_SENHA_ADMIN',
  },
  {
    nome: 'Cliente Demo',
    email: 'cliente@atelievela.test',
    papel: 'cliente',
    env: 'SEED_SENHA_CLIENTE',
  },
] as const;

for (const u of usuarios) {
  const senhaHash = await senha(u.env);
  await prisma.usuario.upsert({
    where: { email: u.email },
    update: { senhaHash, papel: u.papel },
    create: { nome: u.nome, email: u.email, papel: u.papel, senhaHash },
  });
}

for (const [nome, descricao, precoCentavos, estoque] of produtos) {
  const slug = slugify(nome);
  await prisma.produto.upsert({
    where: { slug },
    update: {},
    create: { nome, slug, descricao, precoCentavos, estoque },
  });
}

console.log(`seed: ${usuarios.length} usuários, ${produtos.length} produtos`);
await prisma.$disconnect();
