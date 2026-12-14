export type SkeletonProps = { largura?: string; altura?: string; className?: string };

/** Bloco de carregamento. Decorativo: quem o usa marca o container com aria-busy. */
export function Skeleton({ largura = '100%', altura = '1rem', className = '' }: SkeletonProps) {
  return (
    <span
      className={`skeleton ${className}`.trim()}
      style={{ width: largura, height: altura }}
      aria-hidden="true"
    />
  );
}
