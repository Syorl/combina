'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { chamarApi } from '@/lib/api';
import { ehUuid } from '@/lib/formatar';
import { exigirUsuario } from '@/lib/servidor';
import type { Evento, EventoRascunho } from '@/types/dominio';

const COOKIE = 'rascunho_evento';

export interface DadosRascunho {
  id?: string;
  nome?: string;
  tipoEvento?: string;
  descricao?: string;
  semData?: boolean;
  data?: string;
  horarioInicio?: string;
  horarioFim?: string;
  municipioId?: number;
  bairro?: string;
  endereco?: string;
  convidadosEstimados?: number;
  orcamentoTotal?: number;
  necessidades?: string[];
  etapaAtual: number;
}

/** Lê o rascunho em andamento (o cookie guarda só o id; o conteúdo fica na API). */
export async function lerRascunho(): Promise<EventoRascunho | null> {
  const id = (await cookies()).get(COOKIE)?.value;
  if (!id || !ehUuid(id)) return null;
  const r = await chamarApi<EventoRascunho>(`/eventos/rascunho/${id}`);
  return r.ok && r.dados && !r.dados.publicado ? r.dados : null;
}

/** Salva uma etapa. Devolve o id do rascunho para as próximas etapas. */
export async function salvarEtapa(dados: DadosRascunho): Promise<{ ok: true; id: string } | { ok: false; erro: string }> {
  await exigirUsuario('ORGANIZADOR');
  const corpo: Record<string, unknown> = { ...dados };
  if (dados.id && !ehUuid(dados.id)) delete corpo.id;
  const r = await chamarApi<Evento>('/eventos/rascunho', { metodo: 'POST', corpo });
  if (!r.ok || !r.dados) return { ok: false, erro: r.erro ?? 'Não foi possível salvar o rascunho.' };
  const cookieAtual = (await cookies()).get(COOKIE)?.value;
  if (cookieAtual !== r.dados.id) {
    (await cookies()).set(COOKIE, r.dados.id, { path: '/', httpOnly: true, sameSite: 'lax', maxAge: 60 * 60 * 24 * 30, secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SEGURO !== 'false' });
  }
  return { ok: true, id: r.dados.id };
}

export async function descartarRascunho(): Promise<void> {
  await exigirUsuario('ORGANIZADOR');
  (await cookies()).delete(COOKIE);
  redirect('/organizador/eventos/novo');
}

/** Publica o rascunho e leva ao evento (a API valida nome e data futura). */
export async function publicarRascunho(id: string): Promise<{ erro: string } | never> {
  await exigirUsuario('ORGANIZADOR');
  if (!ehUuid(id)) return { erro: 'Rascunho inválido.' };
  const r = await chamarApi<Evento>(`/eventos/rascunho/${id}/publicar`, { metodo: 'POST' });
  if (!r.ok || !r.dados) return { erro: r.erro ?? 'Não foi possível publicar o evento.' };
  (await cookies()).delete(COOKIE);
  revalidatePath('/organizador/eventos');
  redirect(`/organizador/eventos/${r.dados.id}`);
}
