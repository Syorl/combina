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
  push: boolean;
  obrigatorio: boolean;
}

/** Salva as preferências por tipo e canal (tipos de segurança são sempre ativos, a API garante). */
export async function salvarPreferencias(preferencias: Array<{ tipo: string; plataforma: boolean; email: boolean; push: boolean }>): Promise<{ ok: boolean; erro?: string }> {
  await exigirUsuario();
  const r = await chamarApi<unknown>('/conta/preferencias-notificacao', { metodo: 'PUT', corpo: { preferencias } });
  if (!r.ok) return { ok: false, erro: r.erro ?? 'Não foi possível salvar as preferências.' };
  revalidatePath('/conta/notificacoes');
  return { ok: true };
}

/** Obtém a chave pública VAPID configurada na API (ou null se o envio Web Push estiver desligado). */
export async function obterChavePublicaPush(): Promise<string | null> {
  await exigirUsuario();
  const r = await chamarApi<{ chavePublica: string | null }>('/notificacoes/push/chave-publica');
  return r.ok && r.dados ? r.dados.chavePublica : null;
}

/** Registra a inscrição de Web Push deste aparelho na API. */
export async function inscreverPush(dados: { endpoint: string; p256dh: string; auth: string; userAgent?: string }): Promise<{ ok: boolean; erro?: string }> {
  await exigirUsuario();
  const r = await chamarApi<unknown>('/notificacoes/push/inscricao', { metodo: 'POST', corpo: dados });
  if (!r.ok) return { ok: false, erro: r.erro ?? 'Não foi possível ativar as notificações push.' };
  revalidatePath('/conta/notificacoes');
  return { ok: true };
}

/** Remove a inscrição de Web Push deste aparelho (ou todas da conta, se sem endpoint). */
export async function desinscreverPush(endpoint?: string): Promise<{ ok: boolean; erro?: string }> {
  await exigirUsuario();
  const r = await chamarApi<unknown>('/notificacoes/push/inscricao', { metodo: 'DELETE', corpo: endpoint ? { endpoint } : {} });
  if (!r.ok) return { ok: false, erro: r.erro ?? 'Não foi possível desativar as notificações push.' };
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

export interface PreferenciaNaoPerturbe {
  ativo: boolean;
  inicio: string;
  fim: string;
}

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Não perturbe (f9-13): de/até no fuso de Brasília. */
export async function salvarNaoPerturbe(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario();
  const ativo = dados.get('ativo') === 'on';
  const inicio = String(dados.get('inicio') ?? '').trim();
  const fim = String(dados.get('fim') ?? '').trim();
  const campos = { inicio, fim, ativo: ativo ? 'on' : '' };
  if (!HORA.test(inicio) || !HORA.test(fim)) return { erro: 'Informe o início e o fim no formato HH:MM.', campos };
  if (inicio === fim) return { erro: 'O início e o fim não podem ser iguais.', campos };
  const r = await chamarApi<PreferenciaNaoPerturbe>('/conta/nao-perturbe', { metodo: 'PUT', corpo: { ativo, inicio, fim } });
  if (!r.ok) return { erro: r.erro ?? 'Não foi possível salvar.', campos };
  revalidatePath('/conta/notificacoes');
  return { mensagem: ativo ? `Não perturbe ligado: das ${inicio} às ${fim}.` : 'Não perturbe desligado.' };
}
