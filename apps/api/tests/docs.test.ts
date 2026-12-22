import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../src/app.js';

describe('documentação', () => {
  it('serve o OpenAPI 3.1 com as rotas e os schemas gerados do Zod', async () => {
    const res = await request(app).get('/openapi.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.1.0');
    expect(Object.keys(res.body.paths)).toEqual(
      expect.arrayContaining([
        '/auth/login',
        '/produtos',
        '/pedidos',
        '/pedidos/{id}/cancelar',
        '/atendimento/pedidos',
      ]),
    );
    const pedido = res.body.paths['/pedidos'].post.requestBody.content['application/json'].schema;
    expect(pedido.properties.itens.items.properties.qtd).toMatchObject({ minimum: 1, maximum: 99 });
  });

  it('abre o Swagger UI em /docs', async () => {
    const res = await request(app).get('/docs');
    expect(res.status).toBe(200);
    expect(res.type).toBe('text/html');
    expect(res.text).toContain('SwaggerUIBundle');
  });
});
