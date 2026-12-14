import type { ButtonHTMLAttributes } from 'react';

export type BotaoProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variante?: 'primario' | 'secundario' | 'perigo' | 'fantasma';
  carregando?: boolean;
};

export function Botao({
  variante = 'primario',
  carregando = false,
  disabled,
  className = '',
  type = 'button',
  children,
  ...resto
}: BotaoProps) {
  return (
    <button
      type={type}
      className={`botao botao--${variante} ${className}`.trim()}
      disabled={disabled || carregando}
      aria-busy={carregando || undefined}
      {...resto}
    >
      {carregando && <span className="botao__spinner" aria-hidden="true" />}
      {children}
    </button>
  );
}
