'use server';

import { chamarApi } from '@/lib/api';
import { ehUuid } from '@/lib/formatar';
import { exigirUsuario } from '@/lib/servidor';
import { obterUsuario } from '@/lib/sessao';
import type { MensagemChat, PaginaMensagens } from '@/types/dominio';

export type ResultadoTicket = { ok: true; ticket: string; url: string } | { ok: false };
export type ResultadoEnvio = { ok: true; mensagem: MensagemChat } | { ok: false; erro: string };

function urlPublicaSocket(): string {
  return (process.env.SOCKET_URL_PUBLICA || process.env.NEXT_PUBLIC_SOCKET_URL || '').trim();
}

/**
 * Pede à API um ticket de 60 s e uso único. O JWT fica no servidor do front; o navegador só recebe o ticket
 * e o endereço público do socket (`SOCKET_URL_PUBLICA` / `NEXT_PUBLIC_SOCKET_URL`; vazio = mesma origem).
 * Não depende de cookie de terceiro, funcionando entre domínios diferentes (ex.: Vercel <-> Render).
 */
export async function obterTicketChat(): Promise<ResultadoTicket> {
  await exigirUsuario('ORGANIZADOR', 'FORNECEDOR');
  const r = await chamarApi<{ ticket: string }>('/chat/ticket', { metodo: 'POST' });
  if (!r.ok || !r.dados) return { ok: false };
  return { ok: true, ticket: r.dados.ticket, url: urlPublicaSocket() };
}

/** Ticket de uso único para qualquer perfil autenticado (inclui ADMIN no painel ao vivo do Agora). */
export async function obterTicketSocket(): Promise<ResultadoTicket> {
  await exigirUsuario();
  const r = await chamarApi<{ ticket: string }>('/chat/ticket', { metodo: 'POST' });
  if (!r.ok || !r.dados) return { ok: false };
  return { ok: true, ticket: r.dados.ticket, url: urlPublicaSocket() };
}

/** Ticket opcional para telas públicas (ex.: convite de grupo): não redireciona se o visitante não estiver logado. */
export async function obterTicketSocketOpcional(): Promise<ResultadoTicket> {
  const usuario = await obterUsuario();
  if (!usuario) return { ok: false };
  const r = await chamarApi<{ ticket: string }>('/chat/ticket', { metodo: 'POST' });
  if (!r.ok || !r.dados) return { ok: false };
  return { ok: true, ticket: r.dados.ticket, url: urlPublicaSocket() };
}

export async function carregarMensagens(solicitacaoId: string, antes?: string): Promise<PaginaMensagens | null> {
  await exigirUsuario('ORGANIZADOR', 'FORNECEDOR');
  if (!ehUuid(solicitacaoId) || (antes && !ehUuid(antes))) return null;
  const r = await chamarApi<PaginaMensagens>(`/solicitacoes/${solicitacaoId}/mensagens`, { query: { antes } });
  return r.ok ? r.dados : null;
}

/** Alternativa sem socket: o servidor repassa à API e o gateway distribui a quem estiver conectado. */
export async function enviarMensagemHttp(solicitacaoId: string, texto: string): Promise<ResultadoEnvio> {
  await exigirUsuario('ORGANIZADOR', 'FORNECEDOR');
  if (!ehUuid(solicitacaoId)) return { ok: false, erro: 'Conversa inválida.' };
  const r = await chamarApi<MensagemChat>(`/solicitacoes/${solicitacaoId}/mensagens`, { metodo: 'POST', corpo: { texto } });
  if (!r.ok || !r.dados) return { ok: false, erro: r.erro ?? 'Não foi possível enviar a mensagem.' };
  return { ok: true, mensagem: r.dados };
}

export async function marcarLidasHttp(solicitacaoId: string): Promise<void> {
  await exigirUsuario('ORGANIZADOR', 'FORNECEDOR');
  if (!ehUuid(solicitacaoId)) return;
  await chamarApi(`/solicitacoes/${solicitacaoId}/mensagens/lidas`, { metodo: 'POST' });
}
