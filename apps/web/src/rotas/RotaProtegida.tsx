import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import type { Papel } from '../api/tipos';
import { useSessao } from '../auth/sessao';

/**
 * Sem sessão: manda para /entrar e volta depois. Papel errado: acesso negado.
 * É só experiência de uso; quem protege de verdade é a API (401/403).
 */
export function RotaProtegida({ papel, children }: { papel?: Papel; children: ReactNode }) {
  const { usuario } = useSessao();
  const local = useLocation();

  if (!usuario) {
    return <Navigate to={`/entrar?volta=${encodeURIComponent(local.pathname)}`} replace />;
  }
  if (papel && usuario.papel !== papel) {
    return (
      <section className="pagina">
        <h1>Acesso negado</h1>
        <p>Esta área é só para administradores.</p>
      </section>
    );
  }
  return children;
}
