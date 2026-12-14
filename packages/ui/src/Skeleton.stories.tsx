import type { Meta, StoryObj } from '@storybook/react-vite';
import { Skeleton } from './Skeleton';

const meta = {
  title: 'Componentes/Skeleton',
  component: Skeleton,
} satisfies Meta<typeof Skeleton>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Linha: Story = { args: { largura: '60%' } };

export const CartaoCarregando: Story = {
  render: () => (
    <div aria-busy="true" style={{ display: 'grid', gap: 8, maxWidth: 280 }}>
      <Skeleton altura="180px" />
      <Skeleton largura="70%" altura="1.25rem" />
      <Skeleton largura="40%" />
    </div>
  ),
};
