import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Botao } from './Botao';
import { Campo } from './Campo';
import { Modal } from './Modal';

const meta = {
  title: 'Componentes/Modal',
  component: Modal,
  args: { aberto: true, titulo: 'Confirmar pedido', onFechar: () => {}, children: null },
} satisfies Meta<typeof Modal>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Aberto: Story = {
  args: {
    children: (
      <>
        <p>Seu pedido de 2 itens soma R$ 99,80. Confirmar?</p>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'end' }}>
          <Botao variante="fantasma">Voltar</Botao>
          <Botao>Confirmar</Botao>
        </div>
      </>
    ),
  },
};

export const ComFormulario: Story = {
  args: {
    titulo: 'Editar estoque',
    children: (
      <form style={{ display: 'grid', gap: 16 }} onSubmit={(e) => e.preventDefault()}>
        <Campo label="Estoque" type="number" defaultValue={12} />
        <Botao type="submit">Salvar</Botao>
      </form>
    ),
  },
};

function Interativo() {
  const [aberto, setAberto] = useState(false);
  return (
    <>
      <Botao onClick={() => setAberto(true)}>Abrir modal</Botao>
      <Modal aberto={aberto} titulo="Exemplo" onFechar={() => setAberto(false)}>
        <p>Tab circula dentro do modal; Esc fecha e o foco volta para o botão.</p>
        <Botao onClick={() => setAberto(false)}>Entendi</Botao>
      </Modal>
    </>
  );
}

export const Fechado: Story = { render: () => <Interativo /> };
