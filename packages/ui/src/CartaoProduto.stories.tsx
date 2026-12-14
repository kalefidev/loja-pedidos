import type { Meta, StoryObj } from '@storybook/react-vite';
import { CartaoProduto } from './CartaoProduto';

const meta = {
  title: 'Componentes/Cartão de produto',
  component: CartaoProduto,
  args: {
    nome: 'Vela de lavanda',
    precoCentavos: 4990,
    estoque: 20,
    linkNome: (nome) => <a href="#produto">{nome}</a>,
    onAdicionar: () => {},
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 280 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof CartaoProduto>;
export default meta;
type Story = StoryObj<typeof meta>;

export const EmEstoque: Story = {};
export const UltimasUnidades: Story = { args: { estoque: 3 } };
export const Esgotado: Story = { args: { estoque: 0 } };
export const SemBotao: Story = { args: { onAdicionar: undefined } };
