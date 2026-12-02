'use server';

import { chamarApi } from '@/lib/api';
import { ehUuid } from '@/lib/formatar';
import { exigirUsuario } from '@/lib/servidor';

export interface ItemConversa {
  solicitacaoId: string;
  outraParte: {
    nome: string;
    fotoUrl: string | null;
    notaMedia?: number | null;
    totalAvaliacoes?: number;
    novoNoCombina?: boolean;
  };
  evento: { id: string; nome: string; data: string };
  status: string;
  ultimaMensagem: { previa: string; autor: 'ORGANIZADOR' | 'FORNECEDOR'; data: string } | null;
  naoLidas: number;
  silenciada: boolean;
  arquivada: boolean;
}

export interface PaginaConversas {
  dados: ItemConversa[];
  proximoCursor: string | null;
}

export type FiltroConversas = 'todas' | 'nao-lidas' | 'arquivadas';

export async function listarConversas(filtro: FiltroConversas, busca: string, cursor?: string | null): Promise<PaginaConversas | null> {
  await exigirUsuario('ORGANIZADOR', 'FORNECEDOR');
  const termo = busca.trim().slice(0, 80);
  const r = await chamarApi<PaginaConversas>('/conversas', { query: { filtro, limite: 20, ...(termo ? { busca: termo } : {}), ...(cursor ? { cursor: cursor.slice(0, 300) } : {}) } });
  return r.ok ? r.dados : null;
}

export async function totalNaoLidas(): Promise<number> {
  await exigirUsuario('ORGANIZADOR', 'FORNECEDOR');
  const r = await chamarApi<{ total: number }>('/conversas/nao-lidas');
  return r.ok ? (r.dados?.total ?? 0) : 0;
}

export async function marcarConversaLida(solicitacaoId: string): Promise<void> {
  await exigirUsuario('ORGANIZADOR', 'FORNECEDOR');
  if (!ehUuid(solicitacaoId)) return;
  await chamarApi(`/conversas/${solicitacaoId}/lida`, { metodo: 'POST' });
}

export async function arquivarConversa(solicitacaoId: string, arquivar: boolean): Promise<boolean> {
  await exigirUsuario('ORGANIZADOR', 'FORNECEDOR');
  if (!ehUuid(solicitacaoId)) return false;
  const r = await chamarApi(`/conversas/${solicitacaoId}/arquivar`, { metodo: arquivar ? 'POST' : 'DELETE' });
  return r.ok;
}
