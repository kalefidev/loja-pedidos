import type { Meta, StoryObj } from '@storybook/react-vite';
import { Campo } from './Campo';

const meta = {
  title: 'Componentes/Campo',
  component: Campo,
  args: { label: 'E-mail', type: 'email', placeholder: 'voce@exemplo.com' },
} satisfies Meta<typeof Campo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Padrao: Story = {};
export const ComDica: Story = {
  args: { label: 'Senha', type: 'password', placeholder: '', dica: 'Mínimo de 8 caracteres.' },
};
export const ComErro: Story = {
  args: { defaultValue: 'voce@', erro: 'Informe um e-mail válido.' },
};
export const Desabilitado: Story = { args: { disabled: true, defaultValue: 'cliente@atelie.dev' } };
