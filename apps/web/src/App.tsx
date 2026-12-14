import { Link, NavLink, Route, Routes } from 'react-router';
import { useSessao } from './auth/sessao';
import { useCarrinho } from './carrinho/carrinho';
import { AdminProdutos } from './paginas/AdminProdutos';
import { Cadastro } from './paginas/Cadastro';
import { Carrinho } from './paginas/Carrinho';
import { Catalogo } from './paginas/Catalogo';
import { Entrar } from './paginas/Entrar';
import { NaoEncontrada } from './paginas/NaoEncontrada';
import { Pedidos } from './paginas/Pedidos';
import { Produto } from './paginas/Produto';
import { RotaProtegida } from './rotas/RotaProtegida';

export function Rotas() {
  return (
    <Routes>
      <Route path="/" element={<Catalogo />} />
      <Route path="/produto/:slug" element={<Produto />} />
      <Route path="/carrinho" element={<Carrinho />} />
      <Route path="/entrar" element={<Entrar />} />
      <Route path="/cadastro" element={<Cadastro />} />
      <Route
        path="/pedidos"
        element={
          <RotaProtegida>
            <Pedidos />
          </RotaProtegida>
        }
      />
      <Route
        path="/admin/produtos"
        element={
          <RotaProtegida papel="admin">
            <AdminProdutos />
          </RotaProtegida>
        }
      />
      <Route path="*" element={<NaoEncontrada />} />
    </Routes>
  );
}

export function App() {
  const { usuario, sair } = useSessao();
  const { quantidade } = useCarrinho();

  return (
    <>
      <a href="#conteudo" className="pular">
        Pular para o conteúdo
      </a>
      <header className="cabecalho">
        <div className="cabecalho__dentro">
          <Link to="/" className="marca">
            Ateliê Vela
          </Link>
          <nav aria-label="Principal" className="menu">
            <NavLink to="/" end>
              Catálogo
            </NavLink>
            {usuario && <NavLink to="/pedidos">Pedidos</NavLink>}
            {usuario?.papel === 'admin' && <NavLink to="/admin/produtos">Admin</NavLink>}
            <NavLink to="/carrinho">
              Carrinho{quantidade > 0 && <span className="contador">{quantidade}</span>}
            </NavLink>
            {usuario ? (
              <button type="button" className="menu__sair" onClick={sair}>
                Sair <span className="sr-only">da conta de {usuario.nome}</span>
              </button>
            ) : (
              <NavLink to="/entrar">Entrar</NavLink>
            )}
          </nav>
        </div>
      </header>
      <main id="conteudo" tabIndex={-1}>
        <Rotas />
      </main>
      <footer className="rodape">Ateliê Vela · loja fictícia, projeto de demonstração.</footer>
    </>
  );
}
