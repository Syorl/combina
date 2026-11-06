'use server';

import { revalidatePath } from 'next/cache';
import { chamarApi } from '@/lib/api';
import { ehUuid } from '@/lib/formatar';
import { exigirUsuario } from '@/lib/servidor';
import type { ItemMoodboard, Moodboard } from '@/types/dominio';

/** Moodboard pelo BFF: o navegador só manda ids; dono e permissões são conferidos na API. */
type Resultado<T> = { ok: true; dados: T } | { ok: false; erro: string };
const falha = (erro?: string) => ({ ok: false as const, erro: erro ?? 'Não foi possível salvar. Tente de novo.' });

export async function salvarNoMoodboard(eventoId: string, fotoId: string): Promise<Resultado<ItemMoodboard>> {
  await exigirUsuario('ORGANIZADOR');
  if (!ehUuid(eventoId) || !ehUuid(fotoId)) return falha('Foto ou evento inválido.');
  const r = await chamarApi<ItemMoodboard>(`/eventos/${eventoId}/moodboard`, { metodo: 'POST', corpo: { fotoId } });
  if (!r.ok || !r.dados) return falha(r.erro);
  revalidatePath(`/organizador/eventos/${eventoId}/moodboard`);
  return { ok: true, dados: r.dados };
}

export async function tirarDoMoodboard(eventoId: string, itemId: string): Promise<Resultado<null>> {
  await exigirUsuario('ORGANIZADOR');
  if (!ehUuid(eventoId) || !ehUuid(itemId)) return falha('Foto inválida.');
  const r = await chamarApi(`/eventos/${eventoId}/moodboard/${itemId}`, { metodo: 'DELETE' });
  if (!r.ok) return falha(r.erro);
  revalidatePath(`/organizador/eventos/${eventoId}/moodboard`);
  return { ok: true, dados: null };
}

export async function anotarNoMoodboard(eventoId: string, itemId: string, nota: string): Promise<Resultado<ItemMoodboard>> {
  await exigirUsuario('ORGANIZADOR');
  if (!ehUuid(eventoId) || !ehUuid(itemId)) return falha('Foto inválida.');
  const limpa = String(nota ?? '').trim().slice(0, 140);
  const r = await chamarApi<ItemMoodboard>(`/eventos/${eventoId}/moodboard/${itemId}`, { metodo: 'PATCH', corpo: { nota: limpa || null } });
  if (!r.ok || !r.dados) return falha(r.erro);
  return { ok: true, dados: r.dados };
}

export async function reordenarMoodboard(eventoId: string, ids: string[]): Promise<Resultado<Moodboard>> {
  await exigirUsuario('ORGANIZADOR');
  const validos = ids.filter(ehUuid).slice(0, 60);
  if (!ehUuid(eventoId) || validos.length === 0) return falha('Ordem inválida.');
  const r = await chamarApi<Moodboard>(`/eventos/${eventoId}/moodboard/ordem`, { metodo: 'PUT', corpo: { itens: validos } });
  if (!r.ok || !r.dados) return falha(r.erro);
  return { ok: true, dados: r.dados };
}
