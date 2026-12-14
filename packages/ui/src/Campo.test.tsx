import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Campo } from './Campo';

describe('Campo', () => {
  it('liga o label ao input', () => {
    render(<Campo label="E-mail" />);
    expect(screen.getByLabelText('E-mail').tagName).toBe('INPUT');
  });

  it('sem erro, não marca inválido nem descreve', () => {
    render(<Campo label="E-mail" />);
    const input = screen.getByLabelText('E-mail');
    expect(input.getAttribute('aria-invalid')).toBeNull();
    expect(input.getAttribute('aria-describedby')).toBeNull();
  });

  it('com erro e dica, marca inválido e aponta os dois textos', () => {
    render(<Campo label="Senha" dica="Mínimo de 8" erro="Senha curta" />);
    const input = screen.getByLabelText('Senha');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const ids = input.getAttribute('aria-describedby')!.split(' ');
    const textos = ids.map((id) => document.getElementById(id)?.textContent);
    expect(textos).toEqual(['Mínimo de 8', 'Senha curta']);
  });
});
