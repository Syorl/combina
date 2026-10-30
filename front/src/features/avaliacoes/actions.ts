'use server';

import { revalidatePath } from 'next/cache';
import type { EstadoForm } from '@/types/auth';
import { enviar, exigirUsuario, exigirUuid, texto } from '@/lib/servidor';

/** Resposta pública do fornecedor a uma avaliação recebida (uma vez; a API recusa repetir). */
export async function responderAvaliacao(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  exigirUuid(id);
  const resposta = texto(dados, 'resposta');
  if (resposta.length < 1 || resposta.length > 1000) return { erro: 'Escreva a resposta (até 1000 caracteres).', campos: { resposta } };
  const r = await enviar(`/avaliacoes/${id}/resposta`, { metodo: 'POST', corpo: { resposta } }, 'Esta avaliação já foi respondida.');
  if (!r.ok) return { ...r.estado, campos: { resposta } };
  revalidatePath('/fornecedor/avaliacoes');
  return { mensagem: 'Resposta publicada.' };
}
