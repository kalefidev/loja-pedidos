import type { Meta, StoryObj } from '@storybook/react-vite';
import { Botao } from './Botao';
import { Toast, ToastProvider, useToast } from './Toast';

const meta = {
  title: 'Componentes/Toast',
  component: Toast,
  args: { children: 'Produto adicionado ao carrinho.', onFechar: () => {} },
} satisfies Meta<typeof Toast>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Info: Story = {};
export const Sucesso: Story = { args: { tipo: 'sucesso', children: 'Pedido #42 criado.' } };
export const Erro: Story = {
  args: { tipo: 'erro', children: 'Estoque insuficiente para Vela de lavanda.' },
};

function Disparador() {
  const mostrar = useToast();
  return (
    <Botao onClick={() => mostrar('Produto adicionado ao carrinho.', 'sucesso')}>
      Mostrar aviso
    </Botao>
  );
}

export const ComProvider: Story = {
  render: () => (
    <ToastProvider>
      <Disparador />
    </ToastProvider>
  ),
};
