'use server';

import { chamarApi } from '@/lib/api';
import { exigirUsuario } from '@/lib/servidor';
import type { ModeloProposta, RespostaRapida } from '@/types/dominio';

export async function listarRespostasRapidas(
  solicitacaoId?: string,
): Promise<RespostaRapida[]> {
  await exigirUsuario('FORNECEDOR');
  const r = await chamarApi<RespostaRapida[]>('/fornecedor/respostas-rapidas', {
    query: solicitacaoId ? { solicitacaoId } : undefined,
  });
  return r.ok && r.dados ? r.dados : [];
}

export async function criarRespostaRapida(
  titulo: string,
  texto: string,
): Promise<{ ok: boolean; erro?: string; resposta?: RespostaRapida }> {
  await exigirUsuario('FORNECEDOR');
  const r = await chamarApi<RespostaRapida>('/fornecedor/respostas-rapidas', {
    metodo: 'POST',
    corpo: { titulo: titulo.trim(), texto: texto.trim() },
  });
  if (!r.ok || !r.dados) {
    return { ok: false, erro: r.erro ?? 'Não foi possível salvar a resposta rápida.' };
  }
  return { ok: true, resposta: r.dados };
}

export async function deletarRespostaRapida(
  id: string,
): Promise<{ ok: boolean; erro?: string }> {
  await exigirUsuario('FORNECEDOR');
  const r = await chamarApi(`/fornecedor/respostas-rapidas/${id}`, {
    metodo: 'DELETE',
  });
  if (!r.ok) {
    return { ok: false, erro: r.erro ?? 'Não foi possível excluir a resposta rápida.' };
  }
  return { ok: true };
}

export async function listarModelosProposta(): Promise<ModeloProposta[]> {
  await exigirUsuario('FORNECEDOR');
  const r = await chamarApi<ModeloProposta[]>('/fornecedor/modelos-proposta');
  return r.ok && r.dados ? r.dados : [];
}

export interface DadosCriarModelo {
  nome: string;
  itensInclusos: string;
  valorBase: number;
  percentualSinal: number;
  validadeDias: number;
  observacoes?: string;
}

export async function criarModeloProposta(
  dados: DadosCriarModelo,
): Promise<{ ok: boolean; erro?: string; modelo?: ModeloProposta }> {
  await exigirUsuario('FORNECEDOR');
  const r = await chamarApi<ModeloProposta>('/fornecedor/modelos-proposta', {
    metodo: 'POST',
    corpo: dados,
  });
  if (!r.ok || !r.dados) {
    return { ok: false, erro: r.erro ?? 'Não foi possível salvar o modelo de proposta.' };
  }
  return { ok: true, modelo: r.dados };
}

export async function deletarModeloProposta(
  id: string,
): Promise<{ ok: boolean; erro?: string }> {
  await exigirUsuario('FORNECEDOR');
  const r = await chamarApi(`/fornecedor/modelos-proposta/${id}`, {
    metodo: 'DELETE',
  });
  if (!r.ok) {
    return { ok: false, erro: r.erro ?? 'Não foi possível excluir o modelo de proposta.' };
  }
  return { ok: true };
}
