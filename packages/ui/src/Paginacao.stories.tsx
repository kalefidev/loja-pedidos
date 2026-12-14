import type { Meta, StoryObj } from '@storybook/react-vite';
import { Paginacao } from './Paginacao';

const meta = {
  title: 'Componentes/Paginação',
  component: Paginacao,
  args: { pagina: 1, totalPaginas: 4, onMudar: () => {} },
} satisfies Meta<typeof Paginacao>;
export default meta;
type Story = StoryObj<typeof meta>;

export const PrimeiraPagina: Story = {};
export const Meio: Story = { args: { pagina: 6, totalPaginas: 12 } };
export const UltimaPagina: Story = { args: { pagina: 4 } };
