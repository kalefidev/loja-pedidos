import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Modal } from './Modal';

function Exemplo({ onFechar = () => {} }: { onFechar?: () => void }) {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <button onClick={() => setAberto(true)}>Abrir</button>
      <Modal
        aberto={aberto}
        titulo="Confirmar"
        onFechar={() => {
          onFechar();
          setAberto(false);
        }}
      >
        <button>Ok</button>
      </Modal>
    </>
  );
}

describe('Modal', () => {
  it('não renderiza fechado', () => {
    render(<Exemplo />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('abre com título acessível e foco dentro', async () => {
    const user = userEvent.setup();
    render(<Exemplo />);
    await user.click(screen.getByText('Abrir'));
    const dialogo = screen.getByRole('dialog', { name: 'Confirmar' });
    expect(dialogo.contains(document.activeElement)).toBe(true);
  });

  it('prende o foco: Tab e Shift+Tab giram dentro do modal', async () => {
    const user = userEvent.setup();
    render(<Exemplo />);
    await user.click(screen.getByText('Abrir'));
    const fechar = screen.getByRole('button', { name: 'Fechar' });
    const ok = screen.getByRole('button', { name: 'Ok' });
    expect(document.activeElement).toBe(fechar);
    await user.tab();
    expect(document.activeElement).toBe(ok);
    await user.tab();
    expect(document.activeElement).toBe(fechar);
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(ok);
  });

  it('Esc fecha e devolve o foco a quem abriu', async () => {
    const user = userEvent.setup();
    const onFechar = vi.fn();
    render(<Exemplo onFechar={onFechar} />);
    const abrir = screen.getByText('Abrir');
    await user.click(abrir);
    await user.keyboard('{Escape}');
    expect(onFechar).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(abrir);
  });
});
