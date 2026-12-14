import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

export type TipoToast = 'sucesso' | 'erro' | 'info';

export type ToastProps = { tipo?: TipoToast; children: ReactNode; onFechar?: () => void };

export function Toast({ tipo = 'info', children, onFechar }: ToastProps) {
  return (
    <div className={`toast toast--${tipo}`}>
      <span>{children}</span>
      {onFechar && (
        <button
          type="button"
          className="toast__fechar"
          aria-label="Fechar aviso"
          onClick={onFechar}
        >
          ×
        </button>
      )}
    </div>
  );
}

type Item = { id: number; mensagem: string; tipo: TipoToast };
type Mostrar = (mensagem: string, tipo?: TipoToast) => void;

const ContextoToast = createContext<Mostrar>(() => {});
let proximoId = 0;

/** Região única com aria-live: leitores de tela anunciam cada aviso novo. */
export function ToastProvider({
  children,
  duracao = 4000,
}: {
  children: ReactNode;
  duracao?: number;
}) {
  const [itens, setItens] = useState<Item[]>([]);
  const remover = useCallback((id: number) => setItens((l) => l.filter((t) => t.id !== id)), []);
  const mostrar = useCallback<Mostrar>(
    (mensagem, tipo = 'info') => {
      const id = ++proximoId;
      setItens((l) => [...l, { id, mensagem, tipo }]);
      setTimeout(() => remover(id), duracao);
    },
    [duracao, remover],
  );

  return (
    <ContextoToast.Provider value={mostrar}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {itens.map((t) => (
          <Toast key={t.id} tipo={t.tipo} onFechar={() => remover(t.id)}>
            {t.mensagem}
          </Toast>
        ))}
      </div>
    </ContextoToast.Provider>
  );
}

export const useToast = () => useContext(ContextoToast);
