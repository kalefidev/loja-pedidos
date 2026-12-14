import type { Meta, StoryObj } from '@storybook/react-vite';
import { Botao } from './Botao';

const meta = {
  title: 'Componentes/Botão',
  component: Botao,
  args: { children: 'Finalizar pedido' },
} satisfies Meta<typeof Botao>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Primario: Story = {};
export const Secundario: Story = { args: { variante: 'secundario' } };
export const Perigo: Story = { args: { variante: 'perigo', children: 'Excluir produto' } };
export const Fantasma: Story = { args: { variante: 'fantasma', children: 'Cancelar' } };
export const Carregando: Story = { args: { carregando: true, children: 'Enviando…' } };
export const Desabilitado: Story = { args: { disabled: true } };
