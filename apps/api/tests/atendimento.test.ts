import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { env } from '../src/env.js';
import { limparBanco, logar, TOKEN_SERVICO } from './ajuda.js';

const servico = `Bearer ${TOKEN_SERVICO}`;

let seq = 0;
function produto(estoque = 10, precoCentavos = 1000) {
  seq += 1;
  return prisma.produto.create({
    data: { nome: `Vela ${seq}`, slug: `vela-${seq}`, descricao: 'x', precoCentavos, estoque },
  });
}
const estoque = async (id: number) =>
  (await prisma.produto.findUniqueOrThrow({ where: { id } })).estoque;

const consultar = (pedidoId: number, email: string, extra: object = {}, auth = servico) =>
  request(app)
    .post('/atendimento/pedidos/consulta')
    .set('Authorization', auth)
    .send({ pedidoId, email, ...extra });
const criar = (email: string, itens: object[], extra: object = {}, auth = servico) =>
  request(app)
    .post('/atendimento/pedidos')
    .set('Authorization', auth)
    .send({ email, itens, ...extra });

/** Pedido feito pelo canal de atendimento, com o e-mail informado pelo cliente. */
async function pedidoDe(email: string) {
  const p = await produto();
  const res = await criar(email, [{ produtoId: p.id, qtd: 1 }]);
  expect(res.status).toBe(201);
  return res.body as { id: number };
}

beforeEach(async () => {
  await limparBanco();
});

describe('permissões do token de serviço', () => {
  it('as rotas de atendimento recusam quem não tem o token de serviço', async () => {
    const cliente = await logar('cliente');
    const admin = await logar('admin');
    for (const auth of ['', 'Bearer errado', cliente.auth, admin.auth]) {
      expect((await consultar(1, 'a@exemplo.test', {}, auth)).status).toBe(401);
      expect((await criar('a@exemplo.test', [{ produtoId: 1, qtd: 1 }], {}, auth)).status).toBe(
        401,
      );
    }
    expect(await prisma.pedido.count()).toBe(0);
  });

  it('o token de serviço não abre nenhuma outra rota protegida', async () => {
    const p = await produto(5);
    const { id } = await pedidoDe('a@exemplo.test');
    const tentativas = [
      request(app).get('/pedidos'),
      request(app).get(`/pedidos/${id}`),
      request(app)
        .post('/pedidos')
        .send({ itens: [{ produtoId: p.id, qtd: 1 }] }),
      request(app).patch(`/pedidos/${id}/status`).send({ status: 'pago' }),
      request(app).post(`/pedidos/${id}/cancelar`),
      request(app)
        .post('/produtos')
        .send({ nome: 'X', descricao: 'x', precoCentavos: 1, estoque: 1 }),
      request(app).patch(`/produtos/${p.id}`).send({ estoque: 999 }),
      request(app).delete(`/produtos/${p.id}`),
    ];
    for (const t of tentativas) expect((await t.set('Authorization', servico)).status).toBe(401);
    expect(await estoque(p.id)).toBe(5);
    expect((await prisma.pedido.findUniqueOrThrow({ where: { id } })).status).toBe('pendente');
  });

  it('sem o hash configurado, nenhum token passa', async () => {
    const hash = env.SERVICO_TOKEN_HASH;
    env.SERVICO_TOKEN_HASH = undefined;
    try {
      expect((await consultar(1, 'a@exemplo.test')).status).toBe(401);
    } finally {
      env.SERVICO_TOKEN_HASH = hash;
    }
  });

  it('o usuário interno do canal não pode ser cadastrado nem fazer login', async () => {
    await pedidoDe('a@exemplo.test');
    const interno = await prisma.usuario.findFirstOrThrow({ where: { pedidos: { some: {} } } });
    const conta = { nome: 'x', email: interno.email, senha: 'senha-forte-1' };
    expect((await request(app).post('/auth/cadastro').send(conta)).status).toBe(400);
    expect((await request(app).post('/auth/login').send(conta)).status).toBe(400);
  });
});

describe('POST /atendimento/pedidos/consulta', () => {
  it('devolve o pedido só com número e e-mail certos, sem dados do dono', async () => {
    const cliente = await logar('cliente');
    const p = await produto(5, 2500);
    const { body } = await request(app)
      .post('/pedidos')
      .set('Authorization', cliente.auth)
      .send({ itens: [{ produtoId: p.id, qtd: 2 }] });

    const res = await consultar(body.id, cliente.usuario.email.toUpperCase());
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      id: body.id,
      status: 'pendente',
      totalCentavos: 5000,
      criadoEm: expect.any(String),
      itens: [{ qtd: 2, precoUnitarioCentavos: 2500, produto: { nome: p.nome, slug: p.slug } }],
    });
  });

  it('cliente não vê pedido de outro: e-mail errado e número inexistente respondem igual', async () => {
    const deA = await pedidoDe('a@exemplo.test');
    const deB = await pedidoDe('b@exemplo.test');
    const alheio = await consultar(deB.id, 'a@exemplo.test');
    const inexistente = await consultar(deA.id + 999, 'a@exemplo.test');
    expect(alheio.status).toBe(404);
    expect(inexistente.status).toBe(404);
    expect(alheio.body).toEqual(inexistente.body);
  });

  it('400 sem e-mail ou com número fora do intervalo', async () => {
    expect((await consultar(1, '')).status).toBe(400);
    expect((await consultar(99999999999, 'a@exemplo.test')).status).toBe(400);
  });

  it('5 falhas no mesmo pedido travam a consulta, mesmo com o e-mail certo', async () => {
    const { id } = await pedidoDe('a@exemplo.test');
    for (let i = 0; i < 5; i++)
      expect((await consultar(id, `x${i}@exemplo.test`)).status).toBe(404);
    const res = await consultar(id, 'a@exemplo.test');
    expect(res.status).toBe(429);
    expect(res.body.erro.codigo).toBe('MUITAS_TENTATIVAS');
    // o mesmo limite vale para número que não existe: o 429 não revela nada
    for (let i = 0; i < 5; i++) await consultar(777, `y${i}@exemplo.test`);
    expect((await consultar(777, 'a@exemplo.test')).body).toEqual(res.body);
  });

  it('limita também por e-mail e por origem da conversa', async () => {
    const { id } = await pedidoDe('a@exemplo.test');
    for (let i = 1; i <= 5; i++) await consultar(100 + i, 'a@exemplo.test');
    expect((await consultar(id, 'a@exemplo.test')).status).toBe(429);

    const outro = await pedidoDe('b@exemplo.test');
    for (let i = 1; i <= 5; i++)
      await consultar(200 + i, `z${i}@exemplo.test`, { origem: 'conversa-1' });
    expect((await consultar(outro.id, 'b@exemplo.test', { origem: 'conversa-1' })).status).toBe(
      429,
    );
    expect((await consultar(outro.id, 'b@exemplo.test', { origem: 'conversa-2' })).status).toBe(
      200,
    );
  });

  it('acertos não contam e o limite vale com pedidos em paralelo', async () => {
    const { id } = await pedidoDe('a@exemplo.test');
    for (let i = 0; i < 8; i++) expect((await consultar(id, 'a@exemplo.test')).status).toBe(200);
    const respostas = await Promise.all(
      Array.from({ length: 12 }, (_, i) => consultar(id, `p${i}@exemplo.test`)),
    );
    expect(respostas.filter((r) => r.status === 404).length).toBeLessThanOrEqual(5);
  });

  it('a falha antiga expira', async () => {
    const { id } = await pedidoDe('a@exemplo.test');
    for (let i = 0; i < 5; i++) await consultar(id, `x${i}@exemplo.test`);
    await prisma.tentativaConsulta.updateMany({
      data: { criadoEm: new Date(Date.now() - 16 * 60 * 1000) },
    });
    expect((await consultar(id, 'a@exemplo.test')).status).toBe(200);
  });
});

describe('POST /atendimento/pedidos', () => {
  it('cria o pedido, debita o estoque e não entra na conta de nenhum cliente', async () => {
    const cliente = await logar('cliente');
    const admin = await logar('admin');
    const p = await produto(5, 1000);
    const res = await criar(cliente.usuario.email, [{ produtoId: p.id, qtd: 2 }]);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ status: 'pendente', totalCentavos: 2000 });
    expect(res.body).not.toHaveProperty('usuarioId');
    expect(await estoque(p.id)).toBe(3);

    const meus = await request(app).get('/pedidos').set('Authorization', cliente.auth);
    expect(meus.body).toEqual([]);
    const todos = await request(app).get('/pedidos').set('Authorization', admin.auth);
    expect(todos.body).toHaveLength(1);
    // as respostas de cliente e admin continuam com os mesmos campos de antes
    expect(Object.keys(todos.body[0]).sort()).toEqual([
      'criadoEm',
      'id',
      'itens',
      'status',
      'totalCentavos',
      'usuarioId',
    ]);
    expect((await consultar(res.body.id, cliente.usuario.email)).status).toBe(200);
  });

  it('a mesma chave não grava duas vezes, nem em paralelo', async () => {
    const p = await produto(5);
    const itens = [{ produtoId: p.id, qtd: 2 }];
    const respostas = await Promise.all(
      [1, 2].map(() => criar('a@exemplo.test', itens, { chave: 'rascunho-1' })),
    );
    const depois = await criar('a@exemplo.test', itens, { chave: 'rascunho-1' });
    expect(new Set([...respostas, depois].map((r) => r.body.id)).size).toBe(1);
    expect(await prisma.pedido.count()).toBe(1);
    expect(await estoque(p.id)).toBe(3);
  });

  it('a chave de outro pedido com outro e-mail é recusada', async () => {
    const p = await produto(5);
    const itens = [{ produtoId: p.id, qtd: 1 }];
    await criar('a@exemplo.test', itens, { chave: 'rascunho-2' });
    const res = await criar('b@exemplo.test', itens, { chave: 'rascunho-2' });
    expect(res.status).toBe(409);
    expect(res.body).not.toHaveProperty('id');
  });

  it('400 sem e-mail válido; 409 sem estoque', async () => {
    const p = await produto(1);
    expect((await criar('nao-e-email', [{ produtoId: p.id, qtd: 1 }])).status).toBe(400);
    const res = await criar('a@exemplo.test', [{ produtoId: p.id, qtd: 2 }]);
    expect(res.status).toBe(409);
    expect(res.body.erro.codigo).toBe('ESTOQUE_INSUFICIENTE');
    expect(await estoque(p.id)).toBe(1);
  });
});
