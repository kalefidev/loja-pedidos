import { useEffect } from 'react';

export function useTitulo(titulo: string) {
  useEffect(() => {
    document.title = `${titulo} · Ateliê Vela`;
  }, [titulo]);
}

/** Só aceita caminhos internos ("/x"), para ?volta= não virar redirecionamento aberto. */
export const destinoSeguro = (volta: string | null) =>
  volta && volta.startsWith('/') && !volta.startsWith('//') ? volta : '/';

/** "49,90" ou "49.9" -> 4990. Sem float: separa reais e centavos como texto. */
export function reaisParaCentavos(texto: string): number | null {
  const m = /^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(texto.trim());
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
}

export const centavosParaReais = (centavos: number) =>
  `${Math.trunc(centavos / 100)},${String(centavos % 100).padStart(2, '0')}`;

/** Lista de detalhes de validação da API -> mapa campo -> mensagem ("body.email" vira "email"). */
export function errosDeCampo(detalhes: unknown): Record<string, string> {
  if (!Array.isArray(detalhes)) return {};
  return Object.fromEntries(
    detalhes.map((d: { campo: string; mensagem: string }) => [
      d.campo.replace(/^body\./, ''),
      d.mensagem,
    ]),
  );
}
