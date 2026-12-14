export type PaginacaoProps = {
  pagina: number;
  totalPaginas: number;
  onMudar: (pagina: number) => void;
};

/** Mostra até 5 números ao redor da página atual, mais Anterior/Próxima. */
export function Paginacao({ pagina, totalPaginas, onMudar }: PaginacaoProps) {
  if (totalPaginas <= 1) return null;
  const inicio = Math.max(1, Math.min(pagina - 2, totalPaginas - 4));
  const fim = Math.min(totalPaginas, inicio + 4);
  const numeros = Array.from({ length: fim - inicio + 1 }, (_, i) => inicio + i);

  return (
    <nav aria-label="Paginação" className="paginacao">
      <button
        type="button"
        className="paginacao__item"
        onClick={() => onMudar(pagina - 1)}
        disabled={pagina <= 1}
      >
        Anterior
      </button>
      {numeros.map((n) => (
        <button
          key={n}
          type="button"
          className="paginacao__item"
          aria-label={`Página ${n}`}
          aria-current={n === pagina ? 'page' : undefined}
          onClick={() => onMudar(n)}
        >
          {n}
        </button>
      ))}
      <button
        type="button"
        className="paginacao__item"
        onClick={() => onMudar(pagina + 1)}
        disabled={pagina >= totalPaginas}
      >
        Próxima
      </button>
    </nav>
  );
}
