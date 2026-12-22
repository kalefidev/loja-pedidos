# Arquitetura da API

Projeto de demonstração: a loja fictícia **Ateliê Vela**. A API é Express 5 + Zod 4 + Prisma 7 (PostgreSQL), em TypeScript estrito. A documentação interativa fica em `/docs` (Swagger UI) e o contrato em `/openapi.json` (OpenAPI 3.1).

## Camadas

```mermaid
flowchart LR
  C[Cliente HTTP<br/>web, Swagger UI, agente] --> E[Express 5]
  subgraph API["apps/api"]
    E --> A["auth/middleware.ts<br/>autenticar · exigirPapel"]
    A --> V["erros.ts: validar()<br/>schemas Zod"]
    V --> R["rotas<br/>auth · produtos · pedidos"]
    R --> P[Prisma Client]
    R -. erro .-> H["errorHandler<br/>{ erro: { codigo, mensagem, detalhes } }"]
    O["openapi.ts<br/>z.toJSONSchema"] -. lê os mesmos schemas .-> V
  end
  P --> DB[(PostgreSQL<br/>CHECK estoque >= 0)]
```

- **Validação:** cada rota declara schemas Zod para `params`, `query` e `body`. O mesmo schema valida a requisição e gera o OpenAPI, então a documentação não desatualiza sozinha.
- **Erros:** tudo vira `{ erro: { codigo, mensagem, detalhes? } }` com 400, 401, 403, 404, 409 ou 429.
- **Auth:** login devolve um JWT HS256 de 15 min no corpo. `autenticar` lê `Authorization: Bearer`; `exigirPapel('admin')` protege a escrita de produtos e a mudança de status. Senhas com bcrypt.
- **Dinheiro:** sempre centavos em inteiro.

## Sequência de um pedido

```mermaid
sequenceDiagram
  autonumber
  participant C as Cliente
  participant API as API (POST /pedidos)
  participant DB as PostgreSQL
  C->>API: { itens: [{ produtoId, qtd }] } + Bearer token
  API->>API: valida token e corpo (Zod)
  API->>DB: BEGIN
  API->>DB: SELECT preço dos produtos ativos
  loop cada item, em ordem de produtoId
    API->>DB: UPDATE produtos SET estoque = estoque - qtd<br/>WHERE id = ? AND estoque >= qtd
    alt 0 linhas afetadas
      API->>DB: ROLLBACK
      API-->>C: 409 ESTOQUE_INSUFICIENTE
    end
  end
  API->>DB: INSERT pedido + itens (preço do momento)
  API->>DB: COMMIT
  API-->>C: 201 pedido
```

## Canal de atendimento

As rotas `/atendimento/*` têm autenticação própria (`atendimento/rotas.ts`): um token de serviço, que não é JWT. Assim a permissão é o próprio desenho: o token não passa por `autenticar` e um JWT de cliente ou admin não passa por `autenticarServico`.

A consulta compara o e-mail no servidor (o do dono do pedido ou, em pedido do canal, o informado na compra). Antes de comparar, grava a tentativa na tabela `tentativas_consulta`; se a consulta der certo, o registro é apagado. Registrar primeiro impede que chamadas em paralelo passem do limite.

O limite por pedido tem um custo conhecido: alguém pode errar de propósito e travar a consulta daquele número por 15 minutos.

## Decisões e trade-offs

- **Nunca vender além do estoque.** A checagem e o débito são o mesmo `UPDATE ... WHERE estoque >= qtd`. Com dois pedidos ao mesmo tempo, o segundo espera o lock da linha, reavalia o `WHERE` e afeta 0 linhas. Há um teste com dois `POST /pedidos` em paralelo para estoque 1: sai exatamente um 201 e um 409. O `CHECK (estoque >= 0)` no banco é a segunda rede de proteção.
- **Itens em ordem de `produtoId`.** Dois pedidos com os mesmos produtos travam as linhas na mesma ordem, o que evita deadlock.
- **Mudança de status condicional.** `UPDATE pedidos SET status = novo WHERE id = ? AND status = atual`: dois cancelamentos simultâneos não devolvem o estoque duas vezes.
- **Transições:** `pendente → pago → enviado`; `cancelado` a partir de `pendente` (dono ou admin) ou `pago` (admin). Cancelar devolve o estoque.
- **Pedido de outra pessoa responde 404**, não 403, para não revelar que ele existe.
- **Limite de tentativas no login em memória** (5 falhas por IP a cada 15 min). Simples e suficiente para uma instância; com várias, iria para Redis.
- **OpenAPI sem biblioteca extra:** o Zod 4 já gera JSON Schema 2020-12, que é o dialeto do OpenAPI 3.1. O Swagger UI vem do CDN.

## Próximos passos

- Refresh token (hoje o access token dura 15 min e o cliente faz login de novo).
- Limite de tentativas compartilhado (Redis) se a API rodar em mais de uma instância.
- Paginação em `GET /pedidos`.
