import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { chamarApi } from './api';

const COOKIE_CODIGO = 'local_ibge';
/** Cookie antigo (nome da cidade): não é mais gravado; só é apagado de quem ainda o tem. */
const COOKIE_ANTIGO_ROTULO = 'local_rotulo';
const UM_ANO = 60 * 60 * 24 * 365;

export interface LocalEscolhido {
  /** Código IBGE do município (a única coisa guardada no cookie). */
  codigo: number;
  /** "Salvador, BA": vem da API pelo código (`GET /localidades/:codigoIbge`), só para exibir. */
  rotulo: string;
}

/** Nome da cidade pelo código, uma vez por requisição. Falha da API = sem local (a tela pede para escolher de novo). */
const nomeDaCidade = cache(async (codigo: number): Promise<string | null> => {
  const r = await chamarApi<{ nome: string; uf: string }>(`/localidades/${codigo}`);
  return r.ok && r.dados ? `${r.dados.nome}, ${r.dados.uf}` : null;
});

/** Cidade escolhida pelo usuário (cookie só com o código IBGE, sem dados pessoais); `null` se não escolheu. */
export async function lerLocal(): Promise<LocalEscolhido | null> {
  const codigo = Number((await cookies()).get(COOKIE_CODIGO)?.value);
  if (!Number.isInteger(codigo) || codigo <= 0) return null;
  const rotulo = await nomeDaCidade(codigo);
  return rotulo ? { codigo, rotulo } : null;
}

export async function gravarLocal(codigo: number): Promise<void> {
  const jar = await cookies();
  // Não é segredo e não identifica ninguém: só o código da cidade. Lido só no servidor (httpOnly).
  jar.set(COOKIE_CODIGO, String(codigo), { path: '/', sameSite: 'lax', maxAge: UM_ANO, httpOnly: true, secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SEGURO !== 'false' });
  jar.delete(COOKIE_ANTIGO_ROTULO);
}

export async function limparLocal(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE_CODIGO);
  jar.delete(COOKIE_ANTIGO_ROTULO);
}
