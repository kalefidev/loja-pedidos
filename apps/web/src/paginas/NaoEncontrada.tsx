import { Link } from 'react-router';
import { useTitulo } from '../util';

export function NaoEncontrada() {
  useTitulo('Página não encontrada');
  return (
    <section className="pagina">
      <h1>Página não encontrada</h1>
      <p>
        <Link to="/">Voltar ao catálogo</Link>
      </p>
    </section>
  );
}
