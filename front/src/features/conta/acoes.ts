'use server';

import { revalidatePath } from 'next/cache';
import type { EstadoForm } from '@/types/auth';
import { chamarApi } from '@/lib/api';
import { enviar, exigirUsuario, exigirUuid, texto } from '@/lib/servidor';

const TELEFONE = /^(\+?55\s?)?(\(?\d{2}\)?\s?)?(\d{4,5}-?\d{4})$/;

/** Perfil da conta: nome, telefone (padrão brasileiro) e bio curta. */
export async function salvarPerfilConta(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario();
  const campos = { nome: texto(dados, 'nome'), telefone: texto(dados, 'telefone'), bio: texto(dados, 'bio') };
  if (campos.nome.length < 2) return { erro: 'Informe o seu nome (pelo menos 2 letras).', campos };
  if (campos.telefone && !TELEFONE.test(campos.telefone)) return { erro: 'Telefone inválido. Use o formato (11) 98765-4321.', campos };
  if (campos.bio.length > 280) return { erro: 'A bio pode ter até 280 caracteres.', campos };
  const r = await enviar('/conta/perfil', { metodo: 'PATCH', corpo: { nome: campos.nome, telefone: campos.telefone || undefined, bio: campos.bio || undefined } });
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath('/conta');
  revalidatePath('/painel');
  return { mensagem: 'Perfil salvo.' };
}

export interface PreferenciaNotificacao {
  tipo: string;
  plataforma: boolean;
  email: boolean;
  obrigatorio: boolean;
}

/** Salva as preferências por tipo e canal (tipos de segurança são sempre ativos, a API garante). */
export async function salvarPreferencias(preferencias: Array<{ tipo: string; plataforma: boolean; email: boolean }>): Promise<{ ok: boolean; erro?: string }> {
  await exigirUsuario();
  const r = await chamarApi<unknown>('/conta/preferencias-notificacao', { metodo: 'PUT', corpo: { preferencias } });
  if (!r.ok) return { ok: false, erro: r.erro ?? 'Não foi possível salvar as preferências.' };
  revalidatePath('/conta/notificacoes');
  return { ok: true };
}

/** Silencia ou reativa as notificações de mensagens de uma conversa (a API permite só às partes dela). */
export async function silenciarConversa(solicitacaoId: string, silenciar: boolean): Promise<{ ok: boolean; erro?: string }> {
  await exigirUsuario('ORGANIZADOR', 'FORNECEDOR');
  exigirUuid(solicitacaoId);
  const r = await chamarApi<unknown>(`/solicitacoes/${solicitacaoId}/silenciar`, { metodo: silenciar ? 'POST' : 'DELETE' });
  return r.ok ? { ok: true } : { ok: false, erro: r.erro ?? 'Não foi possível alterar.' };
}
