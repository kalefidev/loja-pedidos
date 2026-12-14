import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { limparBanco, logar } from './ajuda.js';

let seq = 0;
function produto(estoque: number, precoCentavos = 1000, ativo = true) {
  seq += 1;
  return prisma.produto.create({
    data: {
      nome: `Vela ${seq}`,
      slug: `vela-${seq}`,
      descricao: 'x',
      precoCentavos,
      estoque,
      ativo,
    },
  });
}
const estoque = async (id: number) =>
  (await prisma.produto.findUniqueOrThrow({ where: { id } })).estoque;

let cliente: Awaited<ReturnType<typeof logar>>;
let outro: Awaited<ReturnType<typeof logar>>;
let admin: Awaited<ReturnType<typeof logar>>;

beforeEach(async () => {
  await limparBanco();
  [cliente, outro, admin] = await Promise.all([logar(), logar(), logar('admin')]);
});

const pedir = (auth: string, itens: { produtoId: number; qtd: number }[]) =>
  request(app).post('/pedidos').set('Authorization', auth).send({ itens });

describe('POST /pedidos', () => {
  it('cria o pedido, debita o estoque e guarda o preço do momento', async () => {
    const a = await produto(5, 2500);
    const b = await produto(3, 1000);
    const res = await pedir(cliente.auth, [
      { produtoId: a.id, qtd: 2 },
      { produtoId: b.id, qtd: 1 },
    ]);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ status: 'pendente', totalCentavos: 6000 });
    expect(await estoque(a.id)).toBe(3);
    expect(await estoque(b.id)).toBe(2);

    await prisma.produto.update({ where: { id: a.id }, data: { precoCentavos: 9999 } });
    const detalhe = await request(app)
      .get(`/pedidos/${res.body.id}`)
      .set('Authorization', cliente.auth);
    const item = detalhe.body.itens.find((i: { produtoId: number }) => i.produtoId === a.id);
    expect(item.precoUnitarioCentavos).toBe(2500);
  });

  it('409 sem estoque e desfaz os itens já debitados', async () => {
    const a = await produto(5);
    const b = await produto(1);
    const res = await pedir(cliente.auth, [
      { produtoId: a.id, qtd: 2 },
      { produtoId: b.id, qtd: 2 },
    ]);
    expect(res.status).toBe(409);
    expect(res.body.erro).toMatchObject({
      codigo: 'ESTOQUE_INSUFICIENTE',
      detalhes: { produtoId: b.id },
    });
    expect(await estoque(a.id)).toBe(5);
    expect(await prisma.pedido.count()).toBe(0);
  });

  it('concorrência: estoque 1 e dois pedidos ao mesmo tempo → um 201 e um 409', async () => {
    const p = await produto(1);
    const respostas = await Promise.all([
      pedir(cliente.auth, [{ produtoId: p.id, qtd: 1 }]),
      pedir(outro.auth, [{ produtoId: p.id, qtd: 1 }]),
    ]);
    expect(respostas.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await estoque(p.id)).toBe(0);
    expect(await prisma.pedido.count()).toBe(1);
  });

  it('404 para produto inexistente ou inativo', async () => {
    const inativo = await produto(5, 1000, false);
    const res = await pedir(cliente.auth, [
      { produtoId: inativo.id, qtd: 1 },
      { produtoId: 999, qtd: 1 },
    ]);
    expect(res.status).toBe(404);
    expect(res.body.erro.detalhes.faltando).toEqual([inativo.id, 999]);
  });

  it('400 com itens vazios, qtd inválida ou produto repetido; 401 sem token', async () => {
    const p = await produto(5);
    expect((await pedir(cliente.auth, [])).status).toBe(400);
    expect((await pedir(cliente.auth, [{ produtoId: p.id, qtd: 0 }])).status).toBe(400);
    const repetido = await pedir(cliente.auth, [
      { produtoId: p.id, qtd: 1 },
      { produtoId: p.id, qtd: 1 },
    ]);
    expect(repetido.status).toBe(400);
    expect((await request(app).post('/pedidos').send({ itens: [] })).status).toBe(401);
  });
});

describe('GET /pedidos', () => {
  it('cliente vê só os seus; admin vê todos', async () => {
    const p = await produto(10);
    await pedir(cliente.auth, [{ produtoId: p.id, qtd: 1 }]);
    await pedir(outro.auth, [{ produtoId: p.id, qtd: 1 }]);

    const meus = await request(app).get('/pedidos').set('Authorization', cliente.auth);
    expect(meus.body).toHaveLength(1);
    expect(meus.body[0].usuarioId).toBe(cliente.usuario.id);
    expect(meus.body[0].itens[0].produto.nome).toBe(p.nome);

    const todos = await request(app).get('/pedidos').set('Authorization', admin.auth);
    expect(todos.body).toHaveLength(2);
  });

  it('detalhe: dono e admin veem; outro cliente recebe 404', async () => {
    const p = await produto(10);
    const { body } = await pedir(cliente.auth, [{ produtoId: p.id, qtd: 1 }]);
    const ver = (auth: string) =>
      request(app).get(`/pedidos/${body.id}`).set('Authorization', auth);
    expect((await ver(cliente.auth)).status).toBe(200);
    expect((await ver(admin.auth)).status).toBe(200);
    const alheio = await ver(outro.auth);
    expect(alheio.status).toBe(404);
    expect(alheio.body.erro.codigo).toBe('PEDIDO_NAO_ENCONTRADO');
  });
});

describe('POST /pedidos/:id/cancelar', () => {
  it('dono cancela pendente e o estoque volta; não cancela duas vezes', async () => {
    const p = await produto(5);
    const { body } = await pedir(cliente.auth, [{ produtoId: p.id, qtd: 3 }]);
    const cancelar = (auth: string) =>
      request(app).post(`/pedidos/${body.id}/cancelar`).set('Authorization', auth);

    expect((await cancelar(outro.auth)).status).toBe(404);
    const res = await cancelar(cliente.auth);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('cancelado');
    expect(await estoque(p.id)).toBe(5);

    const denovo = await cancelar(cliente.auth);
    expect(denovo.status).toBe(409);
    expect(await estoque(p.id)).toBe(5);
  });

  it('dois cancelamentos simultâneos devolvem o estoque uma vez só', async () => {
    const p = await produto(5);
    const { body } = await pedir(cliente.auth, [{ produtoId: p.id, qtd: 3 }]);
    const cancelar = () =>
      request(app).post(`/pedidos/${body.id}/cancelar`).set('Authorization', cliente.auth);
    const respostas = await Promise.all([cancelar(), cancelar()]);
    expect(respostas.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await estoque(p.id)).toBe(5);
  });

  it('cliente não cancela pedido já pago', async () => {
    const p = await produto(5);
    const { body } = await pedir(cliente.auth, [{ produtoId: p.id, qtd: 1 }]);
    await prisma.pedido.update({ where: { id: body.id }, data: { status: 'pago' } });
    const res = await request(app)
      .post(`/pedidos/${body.id}/cancelar`)
      .set('Authorization', cliente.auth);
    expect(res.status).toBe(409);
  });
});

describe('PATCH /pedidos/:id/status', () => {
  it('admin segue pendente → pago → enviado; depois não cancela', async () => {
    const p = await produto(5);
    const { body } = await pedir(cliente.auth, [{ produtoId: p.id, qtd: 1 }]);
    const mudar = (status: string, auth = admin.auth) =>
      request(app).patch(`/pedidos/${body.id}/status`).set('Authorization', auth).send({ status });

    expect((await mudar('pago', cliente.auth)).status).toBe(403);
    expect((await mudar('enviado')).status).toBe(409);
    expect((await mudar('pago')).body.status).toBe('pago');
    expect((await mudar('enviado')).body.status).toBe('enviado');
    const res = await mudar('cancelado');
    expect(res.status).toBe(409);
    expect(res.body.erro.codigo).toBe('TRANSICAO_INVALIDA');
    expect((await mudar('pendente')).status).toBe(400);
  });

  it('admin cancela pedido pago e o estoque volta', async () => {
    const p = await produto(5);
    const { body } = await pedir(cliente.auth, [{ produtoId: p.id, qtd: 2 }]);
    await prisma.pedido.update({ where: { id: body.id }, data: { status: 'pago' } });
    const res = await request(app)
      .patch(`/pedidos/${body.id}/status`)
      .set('Authorization', admin.auth)
      .send({ status: 'cancelado' });
    expect(res.body.status).toBe('cancelado');
    expect(await estoque(p.id)).toBe(5);
  });
});
