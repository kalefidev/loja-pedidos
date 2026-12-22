# Ateliê Vela — loja com pedidos e controle de estoque

Projeto de demonstração: uma loja fictícia de velas e aromas, full stack em TypeScript. Catálogo com busca, carrinho, cadastro e login, checkout, "meus pedidos" e um painel de admin para produtos e estoque.

![Fluxo de compra: busca no catálogo, carrinho, login, confirmação e o pedido em "meus pedidos"](docs/compra.gif)

**No ar:** [loja](https://loja-pedidos-opal.vercel.app) · [API no Swagger](https://loja-pedidos-opal.vercel.app/api/docs) · [Storybook do design system](https://loja-pedidos-storybook.vercel.app)

Para testar, crie uma conta em **Entrar → Criar conta**. Os produtos e o admin vêm de um seed com dados fictícios.

## O problema

Loja pequena tem estoque curto: o Kit Degustação do seed tem 5 unidades. O jeito ingênuo de vender ("lê o estoque, confere, grava o pedido") quebra quando duas pessoas finalizam a última unidade ao mesmo tempo: as duas leem 1, as duas passam na checagem e a loja vende o que não tem.

## A solução

A checagem e o débito são **o mesmo comando**, dentro de uma transação:

```sql
UPDATE produtos SET estoque = estoque - $qtd WHERE id = $id AND estoque >= $qtd
```

Se o `UPDATE` afeta 0 linhas, a API faz rollback e responde `409 ESTOQUE_INSUFICIENTE`. Com dois pedidos simultâneos, o segundo espera o lock da linha, reavalia o `WHERE` e não passa. Um teste de integração dispara dois `POST /pedidos` em paralelo para estoque 1 e espera exatamente um 201 e um 409. Um `CHECK (estoque >= 0)` no banco é a segunda rede de proteção, e o front mostra o erro de estoque para o cliente (coberto por um teste e2e).

Detalhes da API, com o diagrama de sequência do pedido, em [docs/arquitetura.md](docs/arquitetura.md).

## Canal de atendimento

O [atendente-ia](https://github.com/kalefidev/atendente-ia) consulta e cria pedidos por duas rotas próprias, com um token de serviço que não é conta de usuário nem de admin:

| Rota                                 | O que faz                                                 |
| ------------------------------------ | --------------------------------------------------------- |
| `POST /atendimento/pedidos/consulta` | devolve o pedido só se o número **e** o e-mail conferirem |
| `POST /atendimento/pedidos`          | cria um pedido com o e-mail informado pelo cliente        |

- O token só vale nessas rotas: não lista pedidos, não muda status, não mexe em produto nem em usuário. A API guarda apenas o SHA-256 dele (`SERVICO_TOKEN_HASH`) e compara em tempo constante.
- "Número que não existe" e "e-mail que não confere" têm a mesma resposta.
- 5 consultas erradas em 15 minutos, para o mesmo pedido, e-mail ou conversa, respondem 429. A contagem fica no banco, então vale entre instâncias.
- O pedido do canal não entra na conta de nenhum cliente: fica em um usuário interno sem login, com o e-mail informado. Por isso não aparece em "meus pedidos" no site; o admin vê como os demais.
- A mesma confirmação repetida (mesma `chave`) não grava outro pedido.

## Arquitetura

```mermaid
flowchart LR
  N[Navegador] -->|"/, /produto/…, /carrinho"| W["Web (React + Vite)<br/>arquivos estáticos"]
  N -->|"/api/*"| A["API Express 5<br/>Zod · JWT · Prisma 7"]
  A --> DB[("PostgreSQL<br/>Neon no deploy")]
  W -. usa .-> UI["packages/ui<br/>design system + Storybook"]
```

O front sempre chama `/api/*` na mesma origem. Quem repassa para a API muda conforme o ambiente, mas o contrato é o mesmo:

| Ambiente          | Front                        | `/api/*` vai para                                       |
| ----------------- | ---------------------------- | ------------------------------------------------------- |
| Dev (`npm run …`) | Vite                         | proxy do Vite → API em `localhost:3000`                 |
| `docker compose`  | nginx (sem root, porta 8080) | `proxy_pass` do nginx → container da API                |
| Deploy (Vercel)   | arquivos estáticos           | rewrite → função `api/index.js` com a mesma app Express |

| Camada | Stack                                                                                                        |
| ------ | ------------------------------------------------------------------------------------------------------------ |
| API    | Node 24, Express 5, Zod 4, Prisma 7 (adapter `pg`), JWT (`jose`), bcrypt, OpenAPI 3.1 gerado dos schemas Zod |
| Web    | React 19, Vite, React Router, TanStack Query, carrinho em Context + localStorage                             |
| UI     | `packages/ui`: componentes acessíveis, Storybook com addon de acessibilidade                                 |
| Testes | Vitest + Testing Library + MSW, Supertest com Postgres real, Playwright                                      |
| Infra  | npm workspaces, Docker multi-stage, Docker Compose, GitHub Actions, Vercel + Neon                            |

## Decisões e trade-offs

- **Um projeto só na Vercel.** O SPA sai como estático e a API Express inteira vira uma função em `/api` (rewrite no `vercel.json`). Mesma origem: sem CORS e sem URL da API no build do front. O custo é a API rodar como função serverless (cold start e memória que não é compartilhada entre instâncias).
- **Dinheiro em centavos (inteiro)**, nunca float, da API ao front.
- **Erros num formato só:** `{ erro: { codigo, mensagem, detalhes? } }`, com 400/401/403/404/409/429.
- **Sessão curta:** access token JWT de 15 minutos, guardado em memória e no `sessionStorage` (some ao fechar a aba). Sem refresh token por enquanto: quando vence, o usuário entra de novo.
- **Pedido de outra pessoa responde 404**, não 403, para não revelar que ele existe.
- **Testes e2e criam os próprios dados** pela API (produto com nome único, cliente novo com senha aleatória). Não dependem da ordem nem do estoque do seed, e nenhuma senha fica no repositório.
- **Docker:** imagens multi-stage que rodam sem root (`node` na API, `nginx-unprivileged` no web). Migrations e seed rodam num serviço que executa uma vez e sai, antes da API subir.
- **CI em todo PR:** lint e typecheck → unit e integração (Postgres como serviço) → build das imagens e e2e contra o `docker compose`, com segredos aleatórios gerados a cada execução. Se o e2e falhar, o relatório do Playwright fica como artifact.

## Como rodar

Pré-requisitos: Node 24+ e Docker.

```bash
cp .env.example .env        # preencha JWT_SECRET e as senhas do seed
```

**Tudo em containers** (banco, migrations + seed, API e web):

```bash
docker compose up --build   # http://localhost:8080
```

**Desenvolvimento:**

```bash
npm ci
docker compose up -d db
npm exec -w @loja/api -- prisma migrate deploy
npm run seed -w @loja/api
npm run dev                 # API em http://localhost:3000 (Swagger em /docs)
npm run dev:web             # web em http://localhost:5173
npm run storybook           # design system em http://localhost:6006
```

## Testes

```bash
npm test                    # unit, componentes e integração da API (usa o banco loja_teste do compose)
npm run test:e2e            # Playwright contra o compose (outra URL: E2E_URL=http://...)
npm run lint                # ESLint + Prettier
npm run typecheck
```

Os três fluxos e2e: compra completa (catálogo → carrinho → login → pedido em "meus pedidos"), pedido de produto que esgotou mostrando o erro de estoque, e admin criando um produto que aparece no catálogo.

## Estrutura

```
apps/api/      API Express (src/, prisma/, tests/, Dockerfile)
apps/web/      SPA React (src/, tests/, Dockerfile, nginx.conf)
packages/ui/   design system + Storybook
e2e/           testes Playwright
api/index.js   entrada da função na Vercel
docs/          arquitetura da API e o GIF deste README
```

## O que eu faria a seguir

- **Refresh token** com rotação, para a sessão não cair a cada 15 minutos.
- **Limite de tentativas de login compartilhado** (Redis). Hoje ele fica na memória de cada instância, o que é fraco numa função serverless.
- **Pagamento de verdade:** hoje o status `pendente → pago → enviado` é mudado pelo admin.
- **Paginação em `GET /pedidos`.**
