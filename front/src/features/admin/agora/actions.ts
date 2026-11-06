'use server';

import { revalidatePath } from 'next/cache';
import type { EstadoForm } from '@/types/auth';
import { enviar, exigirUsuario, exigirUuid, texto } from '@/lib/servidor';
import { chamarApi } from '@/lib/api';
import type { PainelAoVivoDados } from './tipos';

export async function pausarFornecedorAgora(
  id: string,
  _: EstadoForm,
  dados: FormData,
): Promise<EstadoForm> {
  await exigirUsuario('ADMIN');
  exigirUuid(id);
  const motivo = texto(dados, 'motivo');
  const corpo = motivo ? { motivo } : undefined;

  const r = await enviar(
    `/admin/agora/fornecedores/${id}/pausar`,
    { metodo: 'POST', corpo },
    'Não foi possível pausar o fornecedor no Combina Agora.',
  );

  if (!r.ok) return r.estado;
  revalidatePath('/admin/agora');
  return { mensagem: 'Fornecedor pausado no Combina Agora e notificado com sucesso.' };
}

export async function advertirFornecedorAgora(
  id: string,
  _: EstadoForm,
  dados: FormData,
): Promise<EstadoForm> {
  await exigirUsuario('ADMIN');
  exigirUuid(id);
  const motivo = texto(dados, 'motivo');
  if (motivo.length < 3) {
    return { erro: 'Informe um motivo claro para a advertência (mínimo de 3 caracteres).' };
  }

  const r = await enviar(
    `/admin/agora/fornecedores/${id}/advertir`,
    { metodo: 'POST', corpo: { motivo } },
    'Não foi possível advertir o fornecedor.',
  );

  if (!r.ok) return r.estado;
  revalidatePath('/admin/agora');
  return { mensagem: 'Advertência enviada ao fornecedor com sucesso.' };
}

export async function encerrarOfertaAgora(
  id: string,
  _: EstadoForm,
  dados: FormData,
): Promise<EstadoForm> {
  await exigirUsuario('ADMIN');
  exigirUuid(id);
  const motivo = texto(dados, 'motivo');
  const corpo = motivo ? { motivo } : undefined;

  const r = await enviar(
    `/admin/agora/ofertas/${id}/encerrar`,
    { metodo: 'POST', corpo },
    'Não foi possível encerrar a oferta relâmpago.',
  );

  if (!r.ok) return r.estado;
  revalidatePath('/admin/agora');
  return { mensagem: 'Oferta relâmpago encerrada com sucesso.' };
}

export async function ocultarAvaliacaoAgora(
  id: string,
  _: EstadoForm,
  dados: FormData,
): Promise<EstadoForm> {
  await exigirUsuario('ADMIN');
  exigirUuid(id);
  const motivo = texto(dados, 'motivo');
  const corpo = motivo ? { motivo } : undefined;

  const r = await enviar(
    `/admin/agora/avaliacoes/${id}/ocultar`,
    { metodo: 'POST', corpo },
    'Não foi possível ocultar a avaliação.',
  );

  if (!r.ok) return r.estado;
  revalidatePath('/admin/agora');
  return { mensagem: 'Avaliação ocultada com sucesso da vitrine.' };
}

export async function atualizarAoVivoAgora(): Promise<PainelAoVivoDados | null> {
  await exigirUsuario('ADMIN');
  const r = await chamarApi<PainelAoVivoDados>('/admin/agora/ao-vivo');
  return r.ok ? r.dados : null;
}
