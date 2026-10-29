'use server';

import { redirect } from 'next/navigation';
import type { EstadoForm, Usuario } from '@/types/auth';
import { chamarApi } from '@/lib/api';
import { encerrarSessao, iniciarSessao } from '@/lib/sessao';

interface RespostaAuth {
  accessToken: string;
  usuario: Usuario;
}

const texto = (dados: FormData, nome: string) => String(dados.get(nome) ?? '');

export async function cadastrar(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const campos = { nome: texto(dados, 'nome'), email: texto(dados, 'email'), perfil: texto(dados, 'perfil') };
  const resposta = await chamarApi<RespostaAuth>('/auth/cadastro', {
    metodo: 'POST',
    corpo: { ...campos, senha: texto(dados, 'senha') },
  });
  if (!resposta.ok || !resposta.dados) {
    return { erro: resposta.status === 409 ? 'Este e-mail já está em uso.' : resposta.erro, campos };
  }
  await iniciarSessao(resposta.dados.accessToken);
  redirect('/painel');
}

export async function entrar(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const campos = { email: texto(dados, 'email') };
  const resposta = await chamarApi<RespostaAuth>('/auth/login', {
    metodo: 'POST',
    corpo: { ...campos, senha: texto(dados, 'senha') },
  });
  if (!resposta.ok || !resposta.dados) {
    return { erro: resposta.status === 401 ? 'E-mail ou senha incorretos.' : resposta.erro, campos };
  }
  await iniciarSessao(resposta.dados.accessToken);
  redirect('/painel');
}

export async function recuperarSenha(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const campos = { email: texto(dados, 'email') };
  const resposta = await chamarApi<{ mensagem: string }>('/auth/recuperar-senha', { metodo: 'POST', corpo: campos });
  if (!resposta.ok) return { erro: resposta.erro, campos };
  return { mensagem: resposta.dados?.mensagem ?? 'Se o e-mail estiver cadastrado, enviaremos um link.' };
}

export async function redefinirSenha(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const novaSenha = texto(dados, 'novaSenha');
  if (novaSenha !== texto(dados, 'confirmacao')) return { erro: 'As senhas não conferem.' };
  const resposta = await chamarApi('/auth/redefinir-senha', {
    metodo: 'POST',
    corpo: { token: texto(dados, 'token'), novaSenha },
  });
  if (!resposta.ok) {
    return { erro: resposta.status === 400 ? 'Link inválido ou expirado. Peça um novo.' : resposta.erro };
  }
  redirect('/auth/login?aviso=senha-redefinida');
}

export async function sair(): Promise<void> {
  await encerrarSessao();
  redirect('/auth/login');
}
