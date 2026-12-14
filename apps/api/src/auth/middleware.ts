import type { RequestHandler } from 'express';
import { jwtVerify, SignJWT } from 'jose';
import { env } from '../env.js';
import { ErroApi } from '../erros.js';
import type { Papel } from '../generated/prisma/client.js';

export type UsuarioToken = { id: number; papel: Papel };

declare module 'express-serve-static-core' {
  interface Request {
    usuario?: UsuarioToken;
  }
}

const chave = new TextEncoder().encode(env.JWT_SECRET);

// Access token curto e sem refresh token (próximo passo no README).
export function gerarToken({ id, papel }: UsuarioToken) {
  return new SignJWT({ papel })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(id))
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(chave);
}

export const autenticar: RequestHandler = async (req, _res, next) => {
  const [tipo, token] = req.headers.authorization?.split(' ') ?? [];
  if (tipo !== 'Bearer' || !token) {
    throw new ErroApi(401, 'NAO_AUTENTICADO', 'Envie o token no cabeçalho Authorization');
  }
  const { payload } = await jwtVerify<{ papel: Papel }>(token, chave, {
    algorithms: ['HS256'],
  }).catch(() => {
    throw new ErroApi(401, 'TOKEN_INVALIDO', 'Token inválido ou expirado');
  });
  req.usuario = { id: Number(payload.sub), papel: payload.papel };
  next();
};

export const exigirPapel =
  (papel: Papel): RequestHandler =>
  (req, _res, next) => {
    if (req.usuario?.papel !== papel) {
      throw new ErroApi(403, 'SEM_PERMISSAO', 'Sem permissão para esta ação');
    }
    next();
  };

export const soAdmin = [autenticar, exigirPapel('admin')];
