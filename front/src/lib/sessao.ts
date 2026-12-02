import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import type { Usuario } from '@/types/auth';
import { chamarApi } from './api';
import { COOKIE_SESSAO } from './config';

/** Lê o `exp` do JWT (sem validar; a API valida) para alinhar a vida do cookie. */
function segundosRestantes(token: string): number {
  try {
    const { exp } = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()) as { exp?: number };
    if (exp) return Math.max(exp - Math.floor(Date.now() / 1000), 0);
  } catch {
    // cai no padrão abaixo
  }
  return 60 * 60 * 24;
}

/**
 * Grava o token no cookie httpOnly. Com `soNesteNavegador`, o cookie não leva Max-Age e some quando o navegador fecha
 * (login sem "Manter conectado"); senão, vive até o `exp` do token.
 */
export async function iniciarSessao(token: string, opcoes: { soNesteNavegador?: boolean } = {}): Promise<void> {
  (await cookies()).set(COOKIE_SESSAO, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SEGURO !== 'false',
    path: '/',
    ...(opcoes.soNesteNavegador ? {} : { maxAge: segundosRestantes(token) }),
  });
}

/** Id da sessão (`sid`) dentro do JWT, sem validar (a API valida e só deixa encerrar a própria sessão). */
function idDaSessao(token: string): string | null {
  try {
    const { sid } = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()) as { sid?: unknown };
    return typeof sid === 'string' && /^[0-9a-f-]{36}$/i.test(sid) ? sid : null;
  } catch {
    return null;
  }
}

export async function encerrarSessao(): Promise<void> {
  (await cookies()).delete(COOKIE_SESSAO);
}

/** "Sair": revoga a sessão na API (o token deixa de valer mesmo se tiver sido copiado) e apaga o cookie. */
export async function sairDaConta(): Promise<void> {
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  const sid = token ? idDaSessao(token) : null;
  if (token && sid) {
    // Falha na API não impede sair deste navegador.
    await chamarApi(`/conta/sessoes/${sid}`, { metodo: 'DELETE', token }).catch(() => undefined);
  }
  await encerrarSessao();
}

/** Usuário da sessão atual, validado na API (`GET /auth/me`), ou null. */
export const obterUsuario = cache(async (): Promise<Usuario | null> => {
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!token) return null;
  const resposta = await chamarApi<Usuario>('/auth/me', { token });
  return resposta.ok ? resposta.dados : null;
});
