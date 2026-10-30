import 'server-only';
import { notFound, redirect } from 'next/navigation';
import type { EstadoForm, Usuario } from '@/types/auth';
import { chamarApi, type OpcoesApi } from './api';
import { ehUuid } from './formatar';
import { cookies } from 'next/headers';
import { COOKIE_SESSAO } from './config';
import { encerrarSessao, obterUsuario } from './sessao';

type Perfil = Usuario['perfil'];

/** Exige sessão válida e um dos perfis; caso contrário redireciona. */
export async function exigirUsuario(...perfis: Perfil[]): Promise<Usuario> {
  const usuario = await obterUsuario();
  if (!usuario) {
    // Havia cookie mas a API recusou (senha trocada, conta bloqueada, expirou): avisa no login.
    const tinhaSessao = Boolean((await cookies()).get(COOKIE_SESSAO)?.value);
    redirect(tinhaSessao ? '/auth/login?aviso=sessao-expirada' : '/auth/login');
  }
  if (perfis.length > 0 && !perfis.includes(usuario.perfil)) redirect('/painel');
  return usuario;
}

/** Valida um id vindo da URL antes de qualquer chamada à API. */
export function exigirUuid(id: string): string {
  if (!ehUuid(id)) notFound();
  return id;
}

/**
 * Busca dados para renderizar uma página: 404 → `notFound()`, sessão expirada → login,
 * perfil errado → painel, outro erro → página de erro amigável.
 */
export async function buscar<T>(caminho: string, opcoes: Omit<OpcoesApi, 'metodo' | 'corpo'> = {}): Promise<T> {
  const resposta = await chamarApi<T>(caminho, opcoes);
  if (resposta.ok && resposta.dados !== null) return resposta.dados;
  if (resposta.status === 404) notFound();
  if (resposta.status === 401) {
    await encerrarSessaoSegura();
    redirect('/auth/login?aviso=sessao-expirada');
  }
  if (resposta.status === 403) redirect('/painel');
  throw new Error(resposta.erro ?? 'Falha ao carregar os dados.');
}

async function encerrarSessaoSegura(): Promise<void> {
  try {
    await encerrarSessao();
  } catch {
    // Em Server Components o cookie não pode ser alterado; o login recria a sessão.
  }
}

export const texto = (dados: FormData, nome: string): string => String(dados.get(nome) ?? '').trim();

export const textoOuUndefined = (dados: FormData, nome: string): string | undefined => texto(dados, nome) || undefined;

/** Resultado padrão das Server Actions de formulário. */
export async function enviar(
  caminho: string,
  opcoes: Pick<OpcoesApi, 'metodo' | 'corpo'>,
  tratar409?: string,
): Promise<{ ok: true; dados: unknown } | { ok: false; estado: EstadoForm }> {
  const resposta = await chamarApi<unknown>(caminho, opcoes);
  if (resposta.ok) return { ok: true, dados: resposta.dados };
  if (resposta.status === 401) redirect('/auth/login?aviso=sessao-expirada');
  return { ok: false, estado: { erro: resposta.status === 409 && tratar409 ? tratar409 : resposta.erro } };
}
