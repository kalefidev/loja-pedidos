import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

const FOCAVEIS =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export type ModalProps = {
  aberto: boolean;
  titulo: string;
  onFechar: () => void;
  children: ReactNode;
};

export function Modal({ aberto, titulo, onFechar, children }: ModalProps) {
  const caixa = useRef<HTMLDivElement>(null);
  const idTitulo = useId();

  // Ao abrir, leva o foco para dentro; ao fechar, devolve para quem abriu.
  useEffect(() => {
    if (!aberto || !caixa.current) return;
    const anterior = document.activeElement as HTMLElement | null;
    (caixa.current.querySelector<HTMLElement>(FOCAVEIS) ?? caixa.current).focus();
    return () => anterior?.focus();
  }, [aberto]);

  if (!aberto) return null;

  // Esc fecha; Tab e Shift+Tab giram entre os focáveis do modal (foco preso).
  function teclado(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onFechar();
      return;
    }
    if (e.key !== 'Tab' || !caixa.current) return;
    const itens = [...caixa.current.querySelectorAll<HTMLElement>(FOCAVEIS)];
    const primeiro = itens[0];
    const ultimo = itens.at(-1);
    if (!primeiro || !ultimo) {
      e.preventDefault();
    } else if (e.shiftKey && document.activeElement === primeiro) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && document.activeElement === ultimo) {
      e.preventDefault();
      primeiro.focus();
    }
  }

  return createPortal(
    <div
      className="modal__fundo"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onFechar();
      }}
    >
      <div
        ref={caixa}
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
        tabIndex={-1}
        className="modal"
        onKeyDown={teclado}
      >
        <div className="modal__cabecalho">
          <h2 id={idTitulo} className="modal__titulo">
            {titulo}
          </h2>
          <button type="button" className="modal__fechar" aria-label="Fechar" onClick={onFechar}>
            ×
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
