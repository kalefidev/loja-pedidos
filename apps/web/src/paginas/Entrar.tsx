import { Botao, Campo } from '@loja/ui';
import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { authApi } from '../api/cliente';
import { useSessao } from '../auth/sessao';
import { destinoSeguro, useTitulo } from '../util';

type Erros = { email?: string | undefined; senha?: string | undefined };

export function Entrar() {
  useTitulo('Entrar');
  const { entrar } = useSessao();
  const navegar = useNavigate();
  const [params] = useSearchParams();
  const [erros, setErros] = useState<Erros>({});

  const login = useMutation({
    mutationFn: (d: { email: string; senha: string }) => authApi.entrar(d.email, d.senha),
    onSuccess: (sessao) => {
      entrar(sessao);
      navegar(destinoSeguro(params.get('volta')), { replace: true });
    },
  });

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const dados = new FormData(e.currentTarget);
    const email = String(dados.get('email') ?? '').trim();
    const senha = String(dados.get('senha') ?? '');
    const novos: Erros = {
      email: !email
        ? 'Informe o e-mail.'
        : /^\S+@\S+\.\S+$/.test(email)
          ? undefined
          : 'E-mail inválido.',
      senha: senha ? undefined : 'Informe a senha.',
    };
    setErros(novos);
    login.reset();
    if (!novos.email && !novos.senha) login.mutate({ email, senha });
  }

  return (
    <section className="pagina pagina--estreita">
      <h1>Entrar</h1>
      <form className="formulario" noValidate onSubmit={enviar}>
        {login.error && (
          <p role="alert" className="aviso aviso--erro">
            {login.error.message}
          </p>
        )}
        <Campo label="E-mail" name="email" type="email" autoComplete="email" erro={erros.email} />
        <Campo
          label="Senha"
          name="senha"
          type="password"
          autoComplete="current-password"
          erro={erros.senha}
        />
        <Botao type="submit" carregando={login.isPending}>
          Entrar
        </Botao>
      </form>
      <p>
        Ainda não tem conta? <Link to="/cadastro">Criar conta</Link>
      </p>
    </section>
  );
}
