import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { gerarToken } from '../src/auth/middleware.js';
import { limparTentativas } from '../src/auth/rotas.js';
import { limparBanco, logar } from './ajuda.js';

const conta = { nome: 'Ana', email: 'Ana@Exemplo.test', senha: 'senha-forte-1' };
const produto = { nome: 'Vela', descricao: 'x', precoCentavos: 100, estoque: 1 };

beforeEach(async () => {
  await limparBanco();
  limparTentativas();
});

describe('POST /auth/cadastro', () => {
  it('cria cliente, devolve token e não expõe a senha', async () => {
    const res = await request(app).post('/auth/cadastro').send(conta);
    expect(res.status).toBe(201);
    expect(res.body.token).toEqual(expect.any(String));
    expect(res.body.usuario).toEqual({
      id: expect.any(Number),
      nome: 'Ana',
      email: 'ana@exemplo.test',
      papel: 'cliente',
    });
  });

  it('409 com e-mail repetido e 400 com senha curta', async () => {
    await request(app).post('/auth/cadastro').send(conta);
    const dup = await request(app)
      .post('/auth/cadastro')
      .send({ ...conta, email: 'ana@exemplo.test' });
    expect(dup.status).toBe(409);
    expect(dup.body.erro.codigo).toBe('EMAIL_EM_USO');
    const curta = await request(app)
      .post('/auth/cadastro')
      .send({ ...conta, senha: '123' });
    expect(curta.status).toBe(400);
  });

  it('não deixa escolher o papel', async () => {
    const res = await request(app)
      .post('/auth/cadastro')
      .send({ ...conta, papel: 'admin' });
    expect(res.body.usuario.papel).toBe('cliente');
  });
});

describe('POST /auth/login', () => {
  beforeEach(async () => {
    await request(app).post('/auth/cadastro').send(conta);
  });

  it('entra com a senha certa (e-mail sem diferenciar maiúsculas)', async () => {
    const res = await request(app)
      .post('/auth/login')
      .send({ email: 'ANA@exemplo.test', senha: conta.senha });
    expect(res.status).toBe(200);
    expect(res.body.usuario.email).toBe('ana@exemplo.test');
  });

  it('401 com senha errada ou e-mail inexistente, mesma mensagem', async () => {
    const errada = await request(app)
      .post('/auth/login')
      .send({ email: conta.email, senha: 'outra-senha' });
    const sem = await request(app)
      .post('/auth/login')
      .send({ email: 'ninguem@exemplo.test', senha: 'outra-senha' });
    expect(errada.status).toBe(401);
    expect(sem.status).toBe(401);
    expect(errada.body).toEqual(sem.body);
    expect(errada.body.erro.codigo).toBe('CREDENCIAIS_INVALIDAS');
  });

  it('429 depois de 5 falhas, mesmo com a senha certa', async () => {
    for (let i = 0; i < 5; i++) {
      await request(app).post('/auth/login').send({ email: conta.email, senha: 'errada' });
    }
    const res = await request(app).post('/auth/login').send(conta);
    expect(res.status).toBe(429);
    expect(res.body.erro.codigo).toBe('MUITAS_TENTATIVAS');
  });
});

describe('proteção das rotas', () => {
  it('401 sem token e com token inválido', async () => {
    const sem = await request(app).post('/produtos').send(produto);
    expect(sem.status).toBe(401);
    expect(sem.body.erro.codigo).toBe('NAO_AUTENTICADO');
    const invalido = await request(app)
      .post('/produtos')
      .set('Authorization', 'Bearer abc.def.ghi')
      .send(produto);
    expect(invalido.status).toBe(401);
    expect(invalido.body.erro.codigo).toBe('TOKEN_INVALIDO');
  });

  it('401 com token assinado por outro segredo', async () => {
    const { SignJWT } = await import('jose');
    const falso = await new SignJWT({ papel: 'admin' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject('1')
      .setExpirationTime('15m')
      .sign(new TextEncoder().encode('outro-segredo-qualquer-com-32-caracteres'));
    const res = await request(app)
      .post('/produtos')
      .set('Authorization', `Bearer ${falso}`)
      .send(produto);
    expect(res.status).toBe(401);
  });

  it('403 para cliente em rota de admin', async () => {
    const { auth } = await logar('cliente');
    const res = await request(app).post('/produtos').set('Authorization', auth).send(produto);
    expect(res.status).toBe(403);
    expect(res.body.erro.codigo).toBe('SEM_PERMISSAO');
  });

  it('admin consegue escrever', async () => {
    const token = await gerarToken({ id: 1, papel: 'admin' });
    const res = await request(app)
      .post('/produtos')
      .set('Authorization', `Bearer ${token}`)
      .send(produto);
    expect(res.status).toBe(201);
  });
});
