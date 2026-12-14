import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';

describe('GET /saude', () => {
  it('responde ok com o banco no ar', async () => {
    const res = await request(app).get('/saude');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('rota desconhecida devolve 404 no formato de erro', async () => {
    const res = await request(app).get('/nao-existe');
    expect(res.status).toBe(404);
    expect(res.body.erro.codigo).toBe('ROTA_NAO_ENCONTRADA');
  });

  it('JSON malformado devolve 400', async () => {
    const res = await request(app)
      .post('/produtos')
      .set('Content-Type', 'application/json')
      .send('{"nome":');
    expect(res.status).toBe(400);
    expect(res.body.erro.codigo).toBe('JSON_INVALIDO');
  });
});
