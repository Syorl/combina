'use server';

import { revalidatePath } from 'next/cache';
import { chamarApi } from '@/lib/api';
import { exigirUsuario, exigirUuid } from '@/lib/servidor';

/** Favoritar/desfavoritar (idempotente na API). Devolve `ok` para a interface otimista desfazer se falhar. */
export async function alternarFavorito(fornecedorId: string, favoritar: boolean): Promise<{ ok: boolean; erro?: string }> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(fornecedorId);
  const r = await chamarApi<unknown>(`/favoritos/${fornecedorId}`, favoritar ? { metodo: 'POST', corpo: {} } : { metodo: 'DELETE' });
  if (!r.ok) return { ok: false, erro: r.erro ?? 'Não foi possível salvar o favorito.' };
  revalidatePath('/organizador/favoritos');
  return { ok: true };
}
