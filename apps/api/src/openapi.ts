import { Router } from 'express';
import { z } from 'zod';
import { consultaBody, pedidoAtendimentoBody } from './atendimento/esquemas.js';
import { cadastroBody, loginBody } from './auth/esquemas.js';
import { criarPedidoBody, statusBody } from './pedidos/esquemas.js';
import {
  idParams,
  listarQuery,
  produtoBody,
  produtoParcial,
  slugParams,
} from './produtos/esquemas.js';

// OpenAPI 3.1 montado à mão a partir dos schemas Zod que a API já usa para validar
// (z.toJSONSchema gera JSON Schema 2020-12, o mesmo dialeto do OpenAPI 3.1).
// As respostas abaixo existem só para a documentação.

type Json = Record<string, unknown>;
const js = (s: z.ZodType, io: 'input' | 'output' = 'input') => {
  const schema = z.toJSONSchema(s, { io }) as Json;
  delete schema.$schema;
  return schema;
};

const data = z.iso.datetime();
const usuario = z.object({
  id: z.int(),
  nome: z.string(),
  email: z.string(),
  papel: z.enum(['cliente', 'admin']),
});
const produto = z.object({
  id: z.int(),
  nome: z.string(),
  slug: z.string(),
  descricao: z.string(),
  precoCentavos: z.int(),
  estoque: z.int(),
  ativo: z.boolean(),
  criadoEm: data,
  atualizadoEm: data,
});
const pedido = z.object({
  id: z.int(),
  usuarioId: z.int(),
  status: z.enum(['pendente', 'pago', 'enviado', 'cancelado']),
  totalCentavos: z.int(),
  criadoEm: data,
  itens: z.array(
    z.object({
      id: z.int(),
      pedidoId: z.int(),
      produtoId: z.int(),
      qtd: z.int(),
      precoUnitarioCentavos: z.int().describe('preço no momento do pedido'),
      produto: z.object({ nome: z.string(), slug: z.string() }),
    }),
  ),
});
const pedidoAtendimento = pedido.omit({ usuarioId: true }).extend({
  itens: z.array(pedido.shape.itens.element.omit({ id: true, pedidoId: true, produtoId: true })),
});
const esquemas = {
  Usuario: usuario,
  Sessao: z.object({ token: z.string().describe('JWT, vale 15 min'), usuario }),
  Produto: produto,
  PaginaProdutos: z.object({
    itens: z.array(produto),
    total: z.int(),
    pagina: z.int(),
    porPagina: z.int(),
  }),
  Pedido: pedido,
  PedidoAtendimento: pedidoAtendimento,
  Erro: z.object({
    erro: z.object({ codigo: z.string(), mensagem: z.string(), detalhes: z.unknown().optional() }),
  }),
};
type Componente = keyof typeof esquemas;

const ref = (nome: Componente) => ({ $ref: `#/components/schemas/${nome}` });
const corpo = (s: z.ZodType) => ({
  required: true,
  content: { 'application/json': { schema: js(s) } },
});
const ok = (descricao: string, schema?: Json) => ({
  description: descricao,
  ...(schema && { content: { 'application/json': { schema } } }),
});
const erros = (...codigos: number[]) =>
  Object.fromEntries(codigos.map((c) => [c, ok(`Erro ${c}`, ref('Erro'))]));
function parametros(s: z.ZodObject, onde: 'path' | 'query') {
  const { properties = {}, required = [] } = js(s) as {
    properties?: Record<string, Json>;
    required?: string[];
  };
  return Object.entries(properties).map(([name, schema]) => ({
    name,
    in: onde,
    required: onde === 'path' || required.includes(name),
    schema,
  }));
}
const comId = { parameters: parametros(idParams, 'path') };
const logado = { security: [{ bearer: [] }] };
const doServico = { security: [{ servico: [] }] };

export const documento = {
  openapi: '3.1.0',
  info: {
    title: 'Ateliê Vela — API da loja',
    version: '1.0.0',
    description:
      'Projeto de demonstração. Valores em centavos (inteiro). Rotas com cadeado pedem `Authorization: Bearer <token>`; o token sai de `/auth/login`.',
  },
  servers: [
    { url: '/api', description: 'Atrás do front (deploy na Vercel e docker compose)' },
    { url: '/', description: 'API direta (npm run dev)' },
  ],
  components: {
    securitySchemes: {
      bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      servico: { type: 'http', scheme: 'bearer', description: 'Token do canal de atendimento' },
    },
    schemas: Object.fromEntries(Object.entries(esquemas).map(([k, s]) => [k, js(s, 'output')])),
  },
  paths: {
    '/saude': { get: { tags: ['saúde'], responses: { 200: ok('API e banco no ar') } } },
    '/auth/cadastro': {
      post: {
        tags: ['auth'],
        summary: 'Cria conta de cliente',
        requestBody: corpo(cadastroBody),
        responses: { 201: ok('Conta criada', ref('Sessao')), ...erros(400, 409) },
      },
    },
    '/auth/login': {
      post: {
        tags: ['auth'],
        summary: 'Entra e recebe o token (5 falhas por IP em 15 min → 429)',
        requestBody: corpo(loginBody),
        responses: { 200: ok('Sessão', ref('Sessao')), ...erros(400, 401, 429) },
      },
    },
    '/produtos': {
      get: {
        tags: ['produtos'],
        summary: 'Lista produtos ativos',
        parameters: parametros(listarQuery, 'query'),
        responses: { 200: ok('Página de produtos', ref('PaginaProdutos')), ...erros(400) },
      },
      post: {
        tags: ['produtos'],
        summary: 'Cria produto (admin)',
        ...logado,
        requestBody: corpo(produtoBody),
        responses: { 201: ok('Criado', ref('Produto')), ...erros(400, 401, 403, 409) },
      },
    },
    '/produtos/{slug}': {
      get: {
        tags: ['produtos'],
        summary: 'Detalhe de produto ativo',
        parameters: parametros(slugParams, 'path'),
        responses: { 200: ok('Produto', ref('Produto')), ...erros(404) },
      },
    },
    '/produtos/{id}': {
      patch: {
        tags: ['produtos'],
        summary: 'Edita produto (admin)',
        ...logado,
        ...comId,
        requestBody: corpo(produtoParcial),
        responses: { 200: ok('Editado', ref('Produto')), ...erros(400, 401, 403, 404, 409) },
      },
      delete: {
        tags: ['produtos'],
        summary: 'Desativa produto (admin)',
        ...logado,
        ...comId,
        responses: { 204: ok('Desativado'), ...erros(401, 403, 404) },
      },
    },
    '/pedidos': {
      post: {
        tags: ['pedidos'],
        summary: 'Cria pedido e debita o estoque numa transação',
        description:
          'Se algum item não tiver estoque, nada é gravado e a resposta é 409 `ESTOQUE_INSUFICIENTE`.',
        ...logado,
        requestBody: corpo(criarPedidoBody),
        responses: { 201: ok('Criado', ref('Pedido')), ...erros(400, 401, 404, 409) },
      },
      get: {
        tags: ['pedidos'],
        summary: 'Lista pedidos (cliente: os seus; admin: todos)',
        ...logado,
        responses: { 200: ok('Pedidos', { type: 'array', items: ref('Pedido') }), ...erros(401) },
      },
    },
    '/pedidos/{id}': {
      get: {
        tags: ['pedidos'],
        summary: 'Detalhe (dono ou admin)',
        ...logado,
        ...comId,
        responses: { 200: ok('Pedido', ref('Pedido')), ...erros(401, 404) },
      },
    },
    '/pedidos/{id}/status': {
      patch: {
        tags: ['pedidos'],
        summary: 'Muda status (admin): pendente → pago → enviado, ou cancelado',
        ...logado,
        ...comId,
        requestBody: corpo(statusBody),
        responses: { 200: ok('Atualizado', ref('Pedido')), ...erros(400, 401, 403, 404, 409) },
      },
    },
    '/atendimento/pedidos/consulta': {
      post: {
        tags: ['atendimento'],
        summary: 'Consulta por número e e-mail (5 falhas em 15 min → 429)',
        ...doServico,
        requestBody: corpo(consultaBody),
        responses: { 200: ok('Pedido', ref('PedidoAtendimento')), ...erros(400, 401, 404, 429) },
      },
    },
    '/atendimento/pedidos': {
      post: {
        tags: ['atendimento'],
        summary: 'Cria pedido pelo canal de atendimento',
        ...doServico,
        requestBody: corpo(pedidoAtendimentoBody),
        responses: {
          201: ok('Criado', ref('PedidoAtendimento')),
          ...erros(400, 401, 404, 409),
        },
      },
    },
    '/pedidos/{id}/cancelar': {
      post: {
        tags: ['pedidos'],
        summary: 'Dono cancela pedido pendente; o estoque volta',
        ...logado,
        ...comId,
        responses: { 200: ok('Cancelado', ref('Pedido')), ...erros(401, 404, 409) },
      },
    },
  },
};

// Swagger UI pelo CDN: sem dependência nova e funciona igual na Vercel.
const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <title>Ateliê Vela — API</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>SwaggerUIBundle({ url: './openapi.json', dom_id: '#swagger-ui' });</script>
</body>
</html>`;

export const rotasDocs = Router();
rotasDocs.get('/openapi.json', (_req, res) => {
  res.json(documento);
});
rotasDocs.get('/docs', (_req, res) => {
  res.type('html').send(html);
});
