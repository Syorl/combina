'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { ehCaminhoRelativoSeguro } from '@/lib/formatar';
import { enviar, exigirUsuario, exigirUuid } from '@/lib/servidor';

/** Marca como lida e segue o link só se for caminho relativo do próprio site; senão, volta à lista. */
export async function abrirNotificacao(id: string, link: string): Promise<void> {
  await exigirUsuario();
  exigirUuid(id);
  await enviar(`/notificacoes/${id}/lida`, { metodo: 'POST' });
  revalidatePath('/notificacoes');
  redirect(ehCaminhoRelativoSeguro(link) ? link : '/notificacoes');
}

export async function marcarLida(id: string): Promise<void> {
  await exigirUsuario();
  exigirUuid(id);
  await enviar(`/notificacoes/${id}/lida`, { metodo: 'POST' });
  revalidatePath('/notificacoes');
}

export async function marcarTodasLidas(): Promise<void> {
  await exigirUsuario();
  await enviar('/notificacoes/lidas', { metodo: 'POST' });
  revalidatePath('/notificacoes');
}
