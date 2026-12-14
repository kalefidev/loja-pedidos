const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Dinheiro trafega em centavos (inteiro); só vira decimal na hora de exibir. */
export const formatarPreco = (centavos: number) => brl.format(centavos / 100);
