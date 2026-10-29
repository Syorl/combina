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

export async function iniciarSessao(token: string): Promise<void> {
  (await cookies()).set(COOKIE_SESSAO, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SEGURO !== 'false',
    path: '/',
    maxAge: segundosRestantes(token),
  });
}

export async function encerrarSessao(): Promise<void> {
  (await cookies()).delete(COOKIE_SESSAO);
}

/** Usuário da sessão atual, validado na API (`GET /auth/me`), ou null. */
export const obterUsuario = cache(async (): Promise<Usuario | null> => {
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!token) return null;
  const resposta = await chamarApi<Usuario>('/auth/me', { token });
  return resposta.ok ? resposta.dados : null;
});
