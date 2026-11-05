'use server';

import { revalidatePath } from 'next/cache';
import type { EstadoForm } from '@/types/auth';
import { enviar, exigirUsuario, exigirUuid, texto } from '@/lib/servidor';

type Decisao = 'aprovar' | 'rejeitar' | 'suspender';

async function decidir(id: string, decisao: Decisao, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ADMIN');
  exigirUuid(id);
  let corpo: { motivo: string } | undefined;
  if (decisao !== 'aprovar') {
    const motivo = texto(dados, 'motivo');
    if (motivo.length < 3) return { erro: 'Informe o motivo (mínimo de 3 caracteres).' };
    corpo = { motivo };
  }
  const r = await enviar(`/admin/fornecedores/${id}/${decisao}`, { metodo: 'POST', corpo });
  if (!r.ok) return r.estado;
  revalidatePath('/admin/fornecedores', 'layout');
  revalidatePath('/admin/fila');
  revalidatePath('/painel');
  return {};
}

export async function aprovarFornecedor(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  return decidir(id, 'aprovar', dados);
}

export async function rejeitarFornecedor(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  return decidir(id, 'rejeitar', dados);
}

export async function suspenderFornecedor(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  return decidir(id, 'suspender', dados);
}

export async function verificarFornecedor(id: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('ADMIN');
  exigirUuid(id);
  const r = await enviar(`/admin/fornecedores/${id}/verificar`, { metodo: 'POST' }, 'Não foi possível verificar este fornecedor.');
  if (!r.ok) return r.estado;
  revalidatePath('/admin/fornecedores', 'layout');
  revalidatePath('/admin/fila');
  revalidatePath('/painel');
  return { mensagem: 'Fornecedor verificado com sucesso.' };
}

const ACOES_DECISAO = ['OCULTAR', 'MANTER', 'ADVERTIR', 'SUSPENDER_FORNECEDOR', 'ARQUIVAR'];

/** Decide uma denúncia: ação e decisão (texto) são obrigatórias. */
export async function decidirDenuncia(denunciaId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ADMIN');
  exigirUuid(denunciaId);
  const acao = texto(dados, 'acao');
  const decisao = texto(dados, 'decisao');
  if (!ACOES_DECISAO.includes(acao)) return { erro: 'Escolha uma ação.' };
  if (decisao.length < 3) return { erro: 'Escreva a decisão (mínimo de 3 caracteres).' };
  const r = await enviar(`/admin/denuncias/${denunciaId}/decidir`, { metodo: 'POST', corpo: { acao, decisao } }, 'Esta denúncia já foi decidida.');
  if (!r.ok) return r.estado;
  revalidatePath('/admin/denuncias');
  revalidatePath('/admin/fila');
  revalidatePath('/painel');
  return {};
}

export async function restaurarModeracao(tipo: 'avaliacoes' | 'mensagens', alvoId: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('ADMIN');
  exigirUuid(alvoId);
  const r = await enviar(`/admin/moderacao/${tipo}/${alvoId}/restaurar`, { metodo: 'POST' });
  if (!r.ok) return r.estado;
  revalidatePath('/admin/denuncias');
  revalidatePath('/admin/fila');
  revalidatePath('/painel');
  return {};
}

export async function bloquearUsuario(usuarioId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ADMIN');
  exigirUuid(usuarioId);
  const motivo = texto(dados, 'motivo');
  if (motivo.length < 3) return { erro: 'Informe o motivo (mínimo de 3 caracteres).' };
  const r = await enviar(`/admin/usuarios/${usuarioId}/bloquear`, { metodo: 'POST', corpo: { motivo } });
  if (!r.ok) return r.estado;
  revalidatePath('/admin/usuarios', 'layout');
  return {};
}

export async function desbloquearUsuario(usuarioId: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('ADMIN');
  exigirUuid(usuarioId);
  const r = await enviar(`/admin/usuarios/${usuarioId}/desbloquear`, { metodo: 'POST' });
  if (!r.ok) return r.estado;
  revalidatePath('/admin/usuarios', 'layout');
  return {};
}
