import type { Preview } from '@storybook/react-vite';
import '../src/estilos.css';

const preview: Preview = {
  // Qualquer violação de acessibilidade falha a story.
  parameters: { a11y: { test: 'error' } },
};

export default preview;
