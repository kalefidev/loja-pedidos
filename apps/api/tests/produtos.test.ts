import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { prisma } from '../src/db.js';
import { limparBanco, logar } from './ajuda.js';

const base = { descricao: 'Vela de teste', precoCentavos: 5000, estoque: 10 };

async function criar(dados: Record<string, unknown>) {
  return prisma.produto.create({
    data: {
      ...base,
      slug: String(dados.nome).toLowerCase().replace(/\s+/g, '-'),
      ...dados,
    } as never,
  });
}

let admin: string;
beforeEach(async () => {
  await limparBanco();
  admin = (await logar('admin')).auth;
});

describe('GET /produtos', () => {
  it('lista só os ativos, paginado, ordenado por nome', async () => {
    await criar({ nome: 'Cedro' });
    await criar({ nome: 'Alecrim' });
    await criar({ nome: 'Baunilha' });
    await criar({ nome: 'Inativa', ativo: false });

    const res = await request(app).get('/produtos?porPagina=2');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(3);
    expect(res.body.pagina).toBe(1);
    expect(res.body.porPagina).toBe(2);
    expect(res.body.itens.map((p: { nome: string }) => p.nome)).toEqual(['Alecrim', 'Baunilha']);

    const pagina2 = await request(app).get('/produtos?porPagina=2&pagina=2');
    expect(pagina2.body.itens.map((p: { nome: string }) => p.nome)).toEqual(['Cedro']);
  });

  it('busca por nome ou descrição sem diferenciar maiúsculas', async () => {
    await criar({ nome: 'Lavanda' });
    await criar({ nome: 'Café', descricao: 'Notas de LAVANDA e café' });
    await criar({ nome: 'Cedro' });

    const res = await request(app).get('/produtos?busca=lavanda');
    expect(res.body.total).toBe(2);
  });

  it('ordena por preço', async () => {
    await criar({ nome: 'Média', precoCentavos: 5000 });
    await criar({ nome: 'Cara', precoCentavos: 9000 });
    await criar({ nome: 'Barata', precoCentavos: 1000 });

    const asc = await request(app).get('/produtos?ordem=preco');
    expect(asc.body.itens.map((p: { nome: string }) => p.nome)).toEqual([
      'Barata',
      'Média',
      'Cara',
    ]);
    const desc = await request(app).get('/produtos?ordem=-preco');
    expect(desc.body.itens.map((p: { nome: string }) => p.nome)).toEqual([
      'Cara',
      'Média',
      'Barata',
    ]);
  });

  it('rejeita parâmetros inválidos com 400', async () => {
    const res = await request(app).get('/produtos?pagina=0&ordem=xyz');
    expect(res.status).toBe(400);
    expect(res.body.erro.codigo).toBe('VALIDACAO');
    const campos = res.body.erro.detalhes.map((d: { campo: string }) => d.campo);
    expect(campos).toEqual(expect.arrayContaining(['query.pagina', 'query.ordem']));
  });
});

describe('GET /produtos/:slug', () => {
  it('devolve o produto ativo', async () => {
    await criar({ nome: 'Lavanda', slug: 'vela-lavanda' });
    const res = await request(app).get('/produtos/vela-lavanda');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ nome: 'Lavanda', precoCentavos: 5000, estoque: 10 });
  });

  it('404 para slug inexistente ou produto inativo', async () => {
    await criar({ nome: 'Velha', slug: 'velha', ativo: false });
    expect((await request(app).get('/produtos/nada')).status).toBe(404);
    const res = await request(app).get('/produtos/velha');
    expect(res.status).toBe(404);
    expect(res.body.erro.codigo).toBe('PRODUTO_NAO_ENCONTRADO');
  });
});

describe('POST /produtos', () => {
  it('cria com slug gerado do nome', async () => {
    const res = await request(app)
      .post('/produtos')
      .set('Authorization', admin)
      .send({ nome: 'Vela Café & Cedro', ...base });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ slug: 'vela-cafe-cedro', ativo: true, precoCentavos: 5000 });
  });

  it('valida preço inteiro em centavos e estoque não negativo', async () => {
    const res = await request(app)
      .post('/produtos')
      .set('Authorization', admin)
      .send({ nome: 'X', descricao: 'Y', precoCentavos: 10.5, estoque: -1 });
    expect(res.status).toBe(400);
    const campos = res.body.erro.detalhes.map((d: { campo: string }) => d.campo);
    expect(campos).toEqual(expect.arrayContaining(['body.precoCentavos', 'body.estoque']));
  });

  it('409 com slug repetido', async () => {
    await criar({ nome: 'Lavanda', slug: 'lavanda' });
    const res = await request(app)
      .post('/produtos')
      .set('Authorization', admin)
      .send({ nome: 'Lavanda', ...base });
    expect(res.status).toBe(409);
    expect(res.body.erro.codigo).toBe('SLUG_DUPLICADO');
  });
});

describe('PATCH /produtos/:id', () => {
  it('edita campos parciais', async () => {
    const p = await criar({ nome: 'Lavanda' });
    const res = await request(app)
      .patch(`/produtos/${p.id}`)
      .set('Authorization', admin)
      .send({ precoCentavos: 6500 });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ nome: 'Lavanda', precoCentavos: 6500 });
  });

  it('404 para id inexistente e 400 para id inválido', async () => {
    expect(
      (await request(app).patch('/produtos/999').set('Authorization', admin).send({ estoque: 1 }))
        .status,
    ).toBe(404);
    expect(
      (await request(app).patch('/produtos/abc').set('Authorization', admin).send({ estoque: 1 }))
        .status,
    ).toBe(400);
  });
});

describe('DELETE /produtos/:id', () => {
  it('desativa sem apagar', async () => {
    const p = await criar({ nome: 'Lavanda' });
    const res = await request(app).delete(`/produtos/${p.id}`).set('Authorization', admin);
    expect(res.status).toBe(204);
    const noBanco = await prisma.produto.findUnique({ where: { id: p.id } });
    expect(noBanco?.ativo).toBe(false);
    expect((await request(app).get('/produtos')).body.total).toBe(0);
  });
});

describe('restrições do banco', () => {
  it('CHECK impede estoque negativo mesmo fora da API', async () => {
    const p = await criar({ nome: 'Lavanda', estoque: 1 });
    await expect(
      prisma.$executeRaw`UPDATE produtos SET estoque = estoque - 2 WHERE id = ${p.id}`,
    ).rejects.toThrow();
  });
});
