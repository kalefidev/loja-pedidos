import { Router } from 'express';
import { soAdmin } from '../auth/middleware.js';
import { prisma } from '../db.js';
import { ErroApi, validar } from '../erros.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  idParams,
  listarQuery,
  produtoBody,
  produtoParcial,
  slugify,
  slugParams,
} from './esquemas.js';

const ordens = {
  nome: { nome: 'asc' },
  preco: { precoCentavos: 'asc' },
  '-preco': { precoCentavos: 'desc' },
  recentes: { criadoEm: 'desc' },
} satisfies Record<string, Prisma.ProdutoOrderByWithRelationInput>;

const naoEncontrado = () => new ErroApi(404, 'PRODUTO_NAO_ENCONTRADO', 'Produto não encontrado');

// P2002 (unique) em produto só pode ser o slug; P2025 é id inexistente.
function traduzirPrisma(err: unknown): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002')
      throw new ErroApi(409, 'SLUG_DUPLICADO', 'Já existe produto com esse slug');
    if (err.code === 'P2025') throw naoEncontrado();
  }
  throw err;
}

export const rotasProdutos = Router();

rotasProdutos.get(
  '/',
  validar({ query: listarQuery }, async ({ query }, _req, res) => {
    const { pagina, porPagina, busca, ordem } = query;
    const where: Prisma.ProdutoWhereInput = {
      ativo: true,
      ...(busca && {
        OR: [
          { nome: { contains: busca, mode: 'insensitive' } },
          { descricao: { contains: busca, mode: 'insensitive' } },
        ],
      }),
    };
    const [itens, total] = await prisma.$transaction([
      prisma.produto.findMany({
        where,
        orderBy: [ordens[ordem], { id: 'asc' }],
        skip: (pagina - 1) * porPagina,
        take: porPagina,
      }),
      prisma.produto.count({ where }),
    ]);
    res.json({ itens, total, pagina, porPagina });
  }),
);

rotasProdutos.get(
  '/:slug',
  validar({ params: slugParams }, async ({ params }, _req, res) => {
    const produto = await prisma.produto.findFirst({ where: { slug: params.slug, ativo: true } });
    if (!produto) throw naoEncontrado();
    res.json(produto);
  }),
);

// Escrita só para admin.
rotasProdutos.post(
  '/',
  soAdmin,
  validar({ body: produtoBody }, async ({ body }, _req, res) => {
    const produto = await prisma.produto
      .create({ data: { ...body, slug: body.slug ?? slugify(body.nome) } })
      .catch(traduzirPrisma);
    res.status(201).json(produto);
  }),
);

rotasProdutos.patch(
  '/:id',
  soAdmin,
  validar({ params: idParams, body: produtoParcial }, async ({ params, body }, _req, res) => {
    const produto = await prisma.produto
      .update({ where: { id: params.id }, data: body })
      .catch(traduzirPrisma);
    res.json(produto);
  }),
);

rotasProdutos.delete(
  '/:id',
  soAdmin,
  validar({ params: idParams }, async ({ params }, _req, res) => {
    await prisma.produto
      .update({ where: { id: params.id }, data: { ativo: false } })
      .catch(traduzirPrisma);
    res.status(204).end();
  }),
);
