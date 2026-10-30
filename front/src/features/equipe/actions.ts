'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { EstadoForm } from '@/types/auth';
import { enviar, exigirUsuario, exigirUuid, texto } from '@/lib/servidor';

export async function convidarMembro(eventoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  const email = texto(dados, 'email');
  const r = await enviar(
    `/eventos/${eventoId}/equipe/convites`,
    { metodo: 'POST', corpo: { email } },
    'A equipe já tem o número máximo de membros. Remova alguém para convidar.',
  );
  if (!r.ok) return { ...r.estado, campos: { email } };
  revalidatePath(`/organizador/eventos/${eventoId}/equipe`);
  // Mensagem genérica da API: não revela se o e-mail tem conta.
  return { mensagem: (r.dados as { mensagem?: string } | null)?.mensagem ?? 'Convite enviado, se o e-mail tiver conta de organizador.' };
}

export async function removerMembro(eventoId: string, membroId: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  exigirUuid(membroId);
  const r = await enviar(`/eventos/${eventoId}/equipe/${membroId}`, { metodo: 'DELETE' });
  if (!r.ok) return r.estado;
  revalidatePath(`/organizador/eventos/${eventoId}/equipe`);
  return {};
}

export async function sairDaEquipe(eventoId: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  const r = await enviar(`/eventos/${eventoId}/equipe/sair`, { metodo: 'POST' });
  if (!r.ok) return r.estado;
  revalidatePath('/painel');
  redirect('/painel');
}

export async function aceitarConvite(conviteId: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(conviteId);
  const r = await enviar(`/convites/${conviteId}/aceitar`, { metodo: 'POST' }, 'Este convite não está mais disponível.');
  if (!r.ok) return r.estado;
  revalidatePath('/painel');
  return {};
}

export async function recusarConvite(conviteId: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(conviteId);
  const r = await enviar(`/convites/${conviteId}/recusar`, { metodo: 'POST' }, 'Este convite não está mais disponível.');
  if (!r.ok) return r.estado;
  revalidatePath('/painel');
  return {};
}
