'use server';

import { revalidatePath } from 'next/cache';
import { chamarApi } from '@/lib/api';
import { ehUuid } from '@/lib/formatar';
import { exigirUsuario } from '@/lib/servidor';
import type { ComboDoFornecedor } from '@/types/dominio';

/** Combina Combo pelo BFF. Desconto e itens são validados de novo na API. */
type Resultado<T> = { ok: true; dados: T } | { ok: false; erro: string };
const falha = (erro?: string) => ({ ok: false as const, erro: erro ?? 'Não foi possível concluir. Tente de novo.' });

/** "SERVICO:uuid" ou "PACOTE:uuid" → corpo da API. */
function item(escolha: string): { servicoId?: string; pacoteId?: string } | null {
  const [tipo, id] = String(escolha ?? '').split(':');
  if (!ehUuid(id)) return null;
  if (tipo === 'SERVICO') return { servicoId: id };
  if (tipo === 'PACOTE') return { pacoteId: id };
  return null;
}

async function acaoFornecedor(caminho: string, corpo: unknown = {}): Promise<Resultado<ComboDoFornecedor>> {
  await exigirUsuario('FORNECEDOR');
  const r = await chamarApi<ComboDoFornecedor>(caminho, { metodo: 'POST', corpo });
  if (!r.ok || !r.dados) return falha(r.erro);
  revalidatePath('/fornecedor/combos');
  return { ok: true, dados: r.dados };
}

export interface NovoCombo {
  nome: string;
  descricao: string;
  descontoPercentual: number;
  item: string;
  parceiros: string[];
  capaFotoId?: string;
}

export async function criarCombo(entrada: NovoCombo): Promise<Resultado<ComboDoFornecedor>> {
  const escolhido = item(entrada.item);
  if (!escolhido) return falha('Escolha um serviço ou pacote seu para o combo.');
  const desconto = Math.round(Number(entrada.descontoPercentual));
  if (!(desconto >= 5 && desconto <= 20)) return falha('O desconto do combo vai de 5% a 20%.');
  const parceiros = [...new Set(entrada.parceiros)].filter(ehUuid).slice(0, 2);
  if (parceiros.length === 0) return falha('Convide 1 ou 2 parceiros.');
  return acaoFornecedor('/fornecedor/combos', {
    nome: String(entrada.nome ?? '').trim().slice(0, 80),
    descricao: String(entrada.descricao ?? '').trim().slice(0, 600),
    descontoPercentual: desconto,
    parceiros,
    ...escolhido,
    ...(entrada.capaFotoId && ehUuid(entrada.capaFotoId) ? { capaFotoId: entrada.capaFotoId } : {}),
  });
}

export async function aceitarCombo(comboId: string, escolha: string): Promise<Resultado<ComboDoFornecedor>> {
  const escolhido = item(escolha);
  if (!ehUuid(comboId) || !escolhido) return falha('Escolha o serviço ou pacote que entra no combo.');
  return acaoFornecedor(`/fornecedor/combos/${comboId}/aceitar`, escolhido);
}

export async function responderCombo(comboId: string, acao: 'recusar' | 'sair' | 'encerrar'): Promise<Resultado<ComboDoFornecedor>> {
  if (!ehUuid(comboId) || !['recusar', 'sair', 'encerrar'].includes(acao)) return falha('Combo inválido.');
  return acaoFornecedor(`/fornecedor/combos/${comboId}/${acao}`);
}

export async function convidarParaCombo(comboId: string, perfilFornecedorId: string): Promise<Resultado<ComboDoFornecedor>> {
  if (!ehUuid(comboId) || !ehUuid(perfilFornecedorId)) return falha('Parceiro inválido.');
  return acaoFornecedor(`/fornecedor/combos/${comboId}/convidar`, { perfilFornecedorId });
}

/** Busca lojas aprovadas para convidar (vitrine pública). */
export async function buscarParceiros(busca: string): Promise<Array<{ id: string; nomeComercial: string; cidade: string; uf: string; logoUrl: string | null }>> {
  await exigirUsuario('FORNECEDOR');
  const termo = String(busca ?? '').trim().slice(0, 60);
  if (termo.length < 2) return [];
  const r = await chamarApi<{ dados: Array<{ id: string; nomeComercial: string; cidade: string; uf: string; logoUrl?: string | null }> }>('/fornecedores', { query: { busca: termo, porPagina: 8 } });
  return (r.dados?.dados ?? []).map((f) => ({ id: f.id, nomeComercial: f.nomeComercial, cidade: f.cidade, uf: f.uf, logoUrl: f.logoUrl ?? null }));
}

export async function pedirOrcamentoCombo(comboId: string, entrada: { eventoId: string; mensagem: string; anexarMoodboard: boolean }): Promise<Resultado<{ solicitacoes: Array<{ id: string; nomeComercial: string }> }>> {
  await exigirUsuario('ORGANIZADOR');
  if (!ehUuid(comboId) || !ehUuid(entrada.eventoId)) return falha('Escolha um dos seus eventos.');
  const mensagem = String(entrada.mensagem ?? '').trim().slice(0, 3000);
  if (mensagem.length < 5) return falha('Escreva uma mensagem para os parceiros (pelo menos 5 caracteres).');
  const r = await chamarApi<{ solicitacoes: Array<{ id: string; nomeComercial: string }> }>(`/combos/${comboId}/solicitar`, {
    metodo: 'POST',
    corpo: { eventoId: entrada.eventoId, mensagem, anexarMoodboard: entrada.anexarMoodboard === true },
  });
  if (!r.ok || !r.dados) return falha(r.erro);
  revalidatePath('/organizador/eventos');
  return { ok: true, dados: r.dados };
}
