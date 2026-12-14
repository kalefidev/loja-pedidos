import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { aoNaoAutorizado, definirToken } from '../api/cliente';
import type { Sessao, Usuario } from '../api/tipos';

const CHAVE = 'loja.sessao';

type ValorSessao = { usuario: Usuario | null; entrar: (s: Sessao) => void; sair: () => void };
const ContextoSessao = createContext<ValorSessao | null>(null);

function lerSalva(): Sessao | null {
  try {
    return JSON.parse(sessionStorage.getItem(CHAVE) ?? 'null');
  } catch {
    return null;
  }
}

/**
 * Sessão em sessionStorage (some ao fechar a aba) e token em memória no cliente HTTP.
 * Não usa localStorage para o token durar o mínimo possível no navegador.
 */
export function SessaoProvider({ children, inicial }: { children: ReactNode; inicial?: Sessao }) {
  const [sessao, setSessao] = useState<Sessao | null>(() => {
    const s = inicial ?? lerSalva();
    definirToken(s?.token ?? null);
    return s;
  });

  const salvar = useCallback((s: Sessao | null) => {
    definirToken(s?.token ?? null);
    if (s) sessionStorage.setItem(CHAVE, JSON.stringify(s));
    else sessionStorage.removeItem(CHAVE);
    setSessao(s);
  }, []);

  useEffect(() => aoNaoAutorizado(() => salvar(null)), [salvar]);

  return (
    <ContextoSessao.Provider
      value={{ usuario: sessao?.usuario ?? null, entrar: salvar, sair: () => salvar(null) }}
    >
      {children}
    </ContextoSessao.Provider>
  );
}

export function useSessao() {
  const valor = useContext(ContextoSessao);
  if (!valor) throw new Error('useSessao fora do SessaoProvider');
  return valor;
}
