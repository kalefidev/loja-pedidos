import type { ErrorRequestHandler, Request, RequestHandler, Response } from 'express';
import { z } from 'zod';
import { Prisma } from './generated/prisma/client.js';

export class ErroApi extends Error {
  constructor(
    public status: number,
    public codigo: string,
    mensagem: string,
    public detalhes?: unknown,
  ) {
    super(mensagem);
  }
}

function traduzir(err: unknown): ErroApi {
  if (err instanceof ErroApi) return err;
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return new ErroApi(409, 'DUPLICADO', 'Registro duplicado');
    if (err.code === 'P2025') return new ErroApi(404, 'NAO_ENCONTRADO', 'Registro não encontrado');
  }
  const e = err as { type?: string; status?: number };
  if (e.type === 'entity.parse.failed') {
    return new ErroApi(400, 'JSON_INVALIDO', 'O corpo não é um JSON válido');
  }
  // Outros erros 4xx do parser de corpo (ex.: corpo grande demais).
  if (e.status && e.status >= 400 && e.status < 500) {
    return new ErroApi(e.status, 'VALIDACAO', 'Requisição inválida');
  }
  console.error(err);
  return new ErroApi(500, 'INTERNO', 'Erro inesperado');
}

// Os 4 parâmetros são obrigatórios para o Express reconhecer o handler de erro.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  const { status, codigo, message: mensagem, detalhes } = traduzir(err);
  res.status(status).json({ erro: { codigo, mensagem, detalhes } });
};

type Esquemas = { params?: z.ZodType; query?: z.ZodType; body?: z.ZodType };
type Dados<E extends Esquemas> = {
  [K in keyof E]: E[K] extends z.ZodType ? z.output<E[K]> : never;
};

// Valida params/query/body e entrega os dados já convertidos ao handler.
// (Express 5 não deixa sobrescrever req.query, por isso os dados vão como argumento.)
export function validar<E extends Esquemas>(
  esquemas: E,
  handler: (dados: Dados<E>, req: Request, res: Response) => unknown,
): RequestHandler {
  return async (req, res) => {
    const dados: Record<string, unknown> = {};
    const detalhes: { campo: string; mensagem: string }[] = [];
    for (const origem of ['params', 'query', 'body'] as const) {
      const esquema = esquemas[origem];
      if (!esquema) continue;
      const r = esquema.safeParse(req[origem] ?? {});
      if (r.success) dados[origem] = r.data;
      else
        detalhes.push(
          ...r.error.issues.map((i) => ({
            campo: [origem, ...i.path].join('.'),
            mensagem: i.message,
          })),
        );
    }
    if (detalhes.length) throw new ErroApi(400, 'VALIDACAO', 'Dados inválidos', detalhes);
    await handler(dados as Dados<E>, req, res);
  };
}
