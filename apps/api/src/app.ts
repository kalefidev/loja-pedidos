import express from 'express';
import { rotasAtendimento } from './atendimento/rotas.js';
import { prisma } from './db.js';
import { ErroApi, errorHandler } from './erros.js';
import { rotasDocs } from './openapi.js';
import { rotasAuth } from './auth/rotas.js';
import { rotasPedidos } from './pedidos/rotas.js';
import { rotasProdutos } from './produtos/rotas.js';

export const app = express();

app.use(express.json());

app.get('/saude', async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: 'ok' });
});

app.use(rotasDocs);
app.use('/auth', rotasAuth);
app.use('/produtos', rotasProdutos);
app.use('/pedidos', rotasPedidos);
app.use('/atendimento', rotasAtendimento);

app.use(() => {
  throw new ErroApi(404, 'ROTA_NAO_ENCONTRADA', 'Rota não encontrada');
});

app.use(errorHandler);
