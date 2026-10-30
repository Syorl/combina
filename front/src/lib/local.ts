import 'server-only';
import { cookies } from 'next/headers';

const COOKIE_CODIGO = 'local_ibge';
const COOKIE_ROTULO = 'local_rotulo';
const UM_ANO = 60 * 60 * 24 * 365;

export interface LocalEscolhido {
  /** Código IBGE do município. */
  codigo: number;
  /** "Salvador, BA": só para exibir (não há endpoint para buscar o nome pelo código). */
  rotulo: string;
}

/** Cidade escolhida pelo usuário (cookie simples, sem dados pessoais); `null` se não escolheu. */
export async function lerLocal(): Promise<LocalEscolhido | null> {
  const jar = await cookies();
  const codigo = Number(jar.get(COOKIE_CODIGO)?.value);
  const rotulo = jar.get(COOKIE_ROTULO)?.value;
  if (!Number.isInteger(codigo) || codigo <= 0 || !rotulo) return null;
  return { codigo, rotulo: rotulo.slice(0, 120) };
}

export async function gravarLocal(codigo: number, rotulo: string): Promise<void> {
  const jar = await cookies();
  // Não é segredo e não identifica ninguém: só a cidade. `lax`, sem httpOnly não é necessário (lido só no servidor).
  const opcoes = { path: '/', sameSite: 'lax' as const, maxAge: UM_ANO, httpOnly: true, secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SEGURO !== 'false' };
  jar.set(COOKIE_CODIGO, String(codigo), opcoes);
  jar.set(COOKIE_ROTULO, rotulo, opcoes);
}

export async function limparLocal(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE_CODIGO);
  jar.delete(COOKIE_ROTULO);
}
