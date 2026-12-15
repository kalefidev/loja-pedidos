// Função da Vercel: a mesma app Express da API (compilada em apps/api/dist pelo build).
// O front chama /api/* na mesma origem; aqui o prefixo sai, como no proxy do Vite e no nginx.
import { app } from '../apps/api/dist/app.js';

export default function handler(req, res) {
  req.url = req.url.replace(/^\/api/, '') || '/';
  return app(req, res);
}
