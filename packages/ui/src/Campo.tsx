import { useId, type InputHTMLAttributes } from 'react';

export type CampoProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  erro?: string | undefined;
  dica?: string;
};

export function Campo({ label, erro, dica, id, className = '', ...resto }: CampoProps) {
  const gerado = useId();
  const idCampo = id ?? gerado;
  const idDica = dica ? `${idCampo}-dica` : undefined;
  const idErro = erro ? `${idCampo}-erro` : undefined;
  const descritoPor = [idDica, idErro].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`campo ${className}`.trim()}>
      <label htmlFor={idCampo} className="campo__label">
        {label}
      </label>
      <input
        id={idCampo}
        className="campo__input"
        aria-invalid={erro ? true : undefined}
        aria-describedby={descritoPor}
        {...resto}
      />
      {dica && (
        <p id={idDica} className="campo__dica">
          {dica}
        </p>
      )}
      {erro && (
        <p id={idErro} className="campo__erro">
          {erro}
        </p>
      )}
    </div>
  );
}
