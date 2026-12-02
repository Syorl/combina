'use server';

import { redirect } from 'next/navigation';
import type { EstadoForm, Usuario } from '@/types/auth';
import { chamarApi } from '@/lib/api';
import { ehCaminhoRelativoSeguro } from '@/lib/formatar';
import { VERSAO_LEGAL } from '@/lib/legal';
import { iniciarSessao, sairDaConta } from '@/lib/sessao';

interface RespostaAuth {
  accessToken: string;
  usuario: Usuario;
}

const texto = (dados: FormData, nome: string) => String(dados.get(nome) ?? '');

/**
 * Para onde ir depois de entrar: o `voltar` do formulário só vale se for um caminho interno (nunca URL externa nem `//host`,
 * que seria open redirect) e não for uma tela de acesso (evita laço); senão, o painel.
 */
function destinoAposAcesso(dados: FormData): string {
  const voltar = texto(dados, 'voltar');
  if (!voltar || !ehCaminhoRelativoSeguro(voltar) || voltar.startsWith('/auth')) return '/painel';
  return voltar;
}

export async function cadastrar(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const campos = { nome: texto(dados, 'nome'), email: texto(dados, 'email'), perfil: texto(dados, 'perfil'), aceite: texto(dados, 'aceite') };
  if (campos.aceite !== 'on') return { erro: 'Para criar a conta, aceite os Termos de uso e a Política de privacidade.', campos };
  const codigo = /^[A-Za-z0-9]{3,20}$/.test(texto(dados, 'indicacao')) ? texto(dados, 'indicacao') : '';
  const resposta = await chamarApi<RespostaAuth>('/auth/cadastro', {
    metodo: 'POST',
    corpo: { nome: campos.nome, email: campos.email, perfil: campos.perfil, aceiteTermosVersao: VERSAO_LEGAL, ...(codigo ? { codigoIndicacao: codigo } : {}), senha: texto(dados, 'senha') },
  });
  if (!resposta.ok || !resposta.dados) {
    return { erro: resposta.status === 409 ? 'Este e-mail já está em uso.' : resposta.erro, campos };
  }
  await iniciarSessao(resposta.dados.accessToken);
  redirect(destinoAposAcesso(dados));
}

export async function entrar(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const campos = { email: texto(dados, 'email') };
  const lembrar = dados.get('lembrar') === 'on';
  const resposta = await chamarApi<RespostaAuth>('/auth/login', {
    metodo: 'POST',
    corpo: { ...campos, senha: texto(dados, 'senha'), lembrar },
  });
  if (!resposta.ok || !resposta.dados) {
    return { erro: resposta.status === 401 ? 'E-mail ou senha incorretos.' : resposta.erro, campos: { ...campos, lembrar: lembrar ? 'on' : '' } };
  }
  await iniciarSessao(resposta.dados.accessToken, { soNesteNavegador: !lembrar });
  redirect(destinoAposAcesso(dados));
}

export async function recuperarSenha(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const campos = { email: texto(dados, 'email') };
  const resposta = await chamarApi<{ mensagem: string }>('/auth/recuperar-senha', { metodo: 'POST', corpo: campos });
  if (!resposta.ok) return { erro: resposta.erro, campos };
  return { mensagem: resposta.dados?.mensagem ?? 'Se existir uma conta com esse e-mail, você vai receber o link em alguns minutos. Confira também a caixa de spam.' };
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
  await sairDaConta();
  redirect('/auth/login');
}
