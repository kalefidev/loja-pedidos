import { Botao, Campo } from '@loja/ui';
import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { ErroApi, authApi } from '../api/cliente';
import { useSessao } from '../auth/sessao';
import { errosDeCampo, useTitulo } from '../util';

type Dados = { nome: string; email: string; senha: string };

export function Cadastro() {
  useTitulo('Criar conta');
  const { entrar } = useSessao();
  const navegar = useNavigate();
  const [erros, setErros] = useState<Record<string, string | undefined>>({});

  const cadastro = useMutation({
    mutationFn: (d: Dados) => authApi.cadastrar(d.nome, d.email, d.senha),
    onSuccess: (sessao) => {
      entrar(sessao);
      navegar('/', { replace: true });
    },
    onError: (e) => {
      if (e instanceof ErroApi && e.codigo === 'EMAIL_EM_USO') setErros({ email: e.message });
      else if (e instanceof ErroApi) setErros(errosDeCampo(e.detalhes));
    },
  });

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const d: Dados = {
      nome: String(f.get('nome') ?? '').trim(),
      email: String(f.get('email') ?? '').trim(),
      senha: String(f.get('senha') ?? ''),
    };
    const novos = {
      nome: d.nome ? undefined : 'Informe seu nome.',
      email: /^\S+@\S+\.\S+$/.test(d.email) ? undefined : 'Informe um e-mail válido.',
      senha: d.senha.length >= 8 ? undefined : 'A senha precisa de 8 caracteres ou mais.',
    };
    setErros(novos);
    cadastro.reset();
    if (!novos.nome && !novos.email && !novos.senha) cadastro.mutate(d);
  }

  // Erros de campo aparecem no próprio campo; o resto vira aviso no topo.
  const deCampo =
    cadastro.error instanceof ErroApi &&
    ['EMAIL_EM_USO', 'VALIDACAO'].includes(cadastro.error.codigo);
  const erroGeral = cadastro.error && !deCampo ? cadastro.error.message : '';

  return (
    <section className="pagina pagina--estreita">
      <h1>Criar conta</h1>
      <form className="formulario" noValidate onSubmit={enviar}>
        {erroGeral && (
          <p role="alert" className="aviso aviso--erro">
            {erroGeral}
          </p>
        )}
        <Campo label="Nome" name="nome" autoComplete="name" erro={erros.nome} />
        <Campo label="E-mail" name="email" type="email" autoComplete="email" erro={erros.email} />
        <Campo
          label="Senha"
          name="senha"
          type="password"
          autoComplete="new-password"
          dica="Mínimo de 8 caracteres."
          erro={erros.senha}
        />
        <Botao type="submit" carregando={cadastro.isPending}>
          Criar conta
        </Botao>
      </form>
      <p>
        Já tem conta? <Link to="/entrar">Entrar</Link>
      </p>
    </section>
  );
}
