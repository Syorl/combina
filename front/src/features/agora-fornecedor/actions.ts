'use server';

import { revalidatePath } from 'next/cache';
import { chamarApi } from '@/lib/api';
import { ehUuid, lerValorBRL } from '@/lib/formatar';
import { exigirUsuario } from '@/lib/servidor';
import type { CriticasItens, CategoriaAgora, ChamadoAgora, DisponibilidadeAgora, FilaAgora, ItemAgora, OfertaAgora, PedidoAgora, ResumoAgora, TipoItemAgora } from '@/types/agora';
import { CATEGORIAS_AGORA } from '@/types/agora';

const CAMINHO = '/fornecedor/agora';
const BASE = '/agora/fornecedor';

export type ResultadoAgora = { ok: true; mensagem?: string } | { ok: false; erro: string };
export type ResultadoCom<T> = { ok: true; mensagem?: string; dados: T } | { ok: false; erro: string };

const falha = (erro: string): { ok: false; erro: string } => ({ ok: false, erro });

function lista<T>(dados: unknown): T[] {
  if (Array.isArray(dados)) return dados as T[];
  const interno = (dados as { dados?: unknown } | null)?.dados;
  return Array.isArray(interno) ? (interno as T[]) : [];
}

type Metodo = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** Chama a API como fornecedor logado; a sessão e o perfil são conferidos aqui e de novo na API. */
async function chamar<T>(caminho: string, metodo: Metodo = 'GET', corpo?: unknown) {
  await exigirUsuario('FORNECEDOR');
  return chamarApi<T>(`${BASE}${caminho}`, { metodo, corpo });
}

async function comando(caminho: string, metodo: Exclude<Metodo, 'GET'>, corpo: unknown, mensagem: string): Promise<ResultadoAgora> {
  const r = await chamar<unknown>(caminho, metodo, corpo);
  if (!r.ok) return falha(r.erro ?? 'Não foi possível concluir.');
  revalidatePath(CAMINHO);
  return { ok: true, mensagem };
}

// ---------- Leitura ----------

export async function carregarFila(): Promise<FilaAgora | null> {
  await exigirUsuario('FORNECEDOR');
  const [p, c, o] = await Promise.all([
    chamarApi<unknown>(`${BASE}/pedidos`),
    chamarApi<unknown>(`${BASE}/chamados`),
    chamarApi<unknown>(`${BASE}/ofertas`),
  ]);
  if (!p.ok) return null;
  return { pedidos: lista<PedidoAgora>(p.dados), chamados: c.ok ? lista<ChamadoAgora>(c.dados) : [], ofertas: o.ok ? lista<OfertaAgora>(o.dados) : [] };
}

export async function carregarResumo(): Promise<ResumoAgora | null> {
  const r = await chamar<ResumoAgora>('/resumo');
  return r.ok ? r.dados : null;
}

export async function carregarDisponibilidade(): Promise<DisponibilidadeAgora | null> {
  const r = await chamar<DisponibilidadeAgora>('/disponibilidade');
  return r.ok ? r.dados : null;
}

export async function carregarItens(): Promise<ItemAgora[] | null> {
  const r = await chamar<unknown>('/itens');
  return r.ok ? lista<ItemAgora>(r.dados) : null;
}

// ---------- Loja ----------

export interface EntradaLoja {
  aberto: boolean;
  /** Quantas horas ficar aberto (1 a 12); o servidor calcula o horário de fechamento. */
  horas: number;
  raioKm: number;
  capacidadePedidosSimultaneos: number;
  entrega: boolean;
  retirada: boolean;
  taxaEntrega: string;
  pedidoMinimo: string;
}

export async function salvarLoja(e: EntradaLoja): Promise<ResultadoCom<DisponibilidadeAgora>> {
  await exigirUsuario('FORNECEDOR');
  if (!Number.isInteger(e.raioKm) || e.raioKm < 1 || e.raioKm > 30) return falha('O raio deve ficar entre 1 e 30 km.');
  if (!Number.isInteger(e.capacidadePedidosSimultaneos) || e.capacidadePedidosSimultaneos < 1 || e.capacidadePedidosSimultaneos > 20) return falha('A capacidade deve ficar entre 1 e 20 pedidos ao mesmo tempo.');
  if (!e.entrega && !e.retirada) return falha('Escolha entrega, retirada ou as duas.');
  const taxa = e.taxaEntrega.trim() ? lerValorBRL(e.taxaEntrega) : '0';
  if (taxa === null) return falha('Taxa de entrega inválida.');
  const minimo = e.pedidoMinimo.trim() ? lerValorBRL(e.pedidoMinimo) : null;
  if (e.pedidoMinimo.trim() && minimo === null) return falha('Pedido mínimo inválido.');
  if (!Number.isInteger(e.horas) || e.horas < 1 || e.horas > 12) return falha('Escolha de 1 a 12 horas aberto.');
  const r = await chamar<DisponibilidadeAgora>('/disponibilidade', 'PUT', {
    aberto: e.aberto,
    ...(e.aberto ? { abertoAte: new Date(Date.now() + e.horas * 3_600_000).toISOString() } : {}),
    raioKm: e.raioKm,
    capacidadePedidosSimultaneos: e.capacidadePedidosSimultaneos,
    entrega: e.entrega,
    retirada: e.retirada,
    taxaEntrega: taxa,
    ...(minimo !== null ? { pedidoMinimo: minimo } : {}),
  });
  if (!r.ok || !r.dados) return falha(r.erro ?? 'Não foi possível salvar.');
  revalidatePath(CAMINHO);
  return { ok: true, dados: r.dados, mensagem: e.aberto ? 'Loja aberta. Os pedidos vão aparecer aqui.' : 'Loja fechada.' };
}

// ---------- Cardápio ----------

export interface EntradaItem {
  tipo: TipoItemAgora;
  nome: string;
  descricao: string;
  preco: string;
  unidade: string;
  categoria: CategoriaAgora;
  tempoPreparoMin: number;
  /** Vazio = sem limite. */
  estoqueDia: string;
  horarios: string[];
  vagasPorHorario: string;
}

function montarItem(e: EntradaItem): { corpo: Record<string, unknown> } | { erro: string } {
  const nome = e.nome.trim();
  if (nome.length < 2 || nome.length > 80) return { erro: 'O nome deve ter de 2 a 80 caracteres.' };
  if (e.descricao.length > 300) return { erro: 'A descrição deve ter até 300 caracteres.' };
  const preco = lerValorBRL(e.preco);
  if (preco === null || Number(preco) <= 0) return { erro: 'Informe um preço maior que zero.' };
  const unidade = e.unidade.trim();
  if (!unidade || unidade.length > 40) return { erro: 'Informe a unidade (ex.: un, pizza grande).' };
  if (!(e.categoria in CATEGORIAS_AGORA)) return { erro: 'Categoria inválida.' };
  if (!Number.isInteger(e.tempoPreparoMin) || e.tempoPreparoMin < 0 || e.tempoPreparoMin > 480) return { erro: 'Tempo de preparo de 0 a 480 minutos.' };
  const estoque = e.estoqueDia.trim() === '' ? null : Number(e.estoqueDia);
  if (estoque !== null && (!Number.isInteger(estoque) || estoque < 0 || estoque > 100000)) return { erro: 'Estoque do dia inválido.' };
  const corpo: Record<string, unknown> = {
    tipo: e.tipo,
    nome,
    descricao: e.descricao.trim() || null,
    preco,
    unidade,
    categoria: e.categoria,
    tempoPreparoMin: e.tempoPreparoMin,
    estoqueDia: estoque,
  };
  if (e.tipo === 'RESERVA') {
    const horarios = [...new Set(e.horarios.filter((h) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h)))].sort();
    if (horarios.length === 0) return { erro: 'Informe ao menos um horário de reserva.' };
    if (horarios.length > 24) return { erro: 'No máximo 24 horários.' };
    const vagas = Number(e.vagasPorHorario);
    if (!Number.isInteger(vagas) || vagas < 1 || vagas > 500) return { erro: 'Informe as vagas por horário (em pessoas).' };
    corpo.horarios = horarios;
    corpo.vagasPorHorario = vagas;
  }
  return { corpo };
}

export async function criarItem(e: EntradaItem): Promise<ResultadoCom<{ id: string }>> {
  await exigirUsuario('FORNECEDOR');
  const m = montarItem(e);
  if ('erro' in m) return falha(m.erro);
  const r = await chamar<{ id: string }>('/itens', 'POST', { ...m.corpo, ativo: true });
  if (!r.ok || !r.dados?.id) return falha(r.erro ?? 'Não foi possível criar o item.');
  revalidatePath(CAMINHO);
  return { ok: true, dados: { id: r.dados.id }, mensagem: 'Item criado.' };
}

export async function atualizarItem(id: string, e: EntradaItem): Promise<ResultadoAgora> {
  await exigirUsuario('FORNECEDOR');
  if (!ehUuid(id)) return falha('Item inválido.');
  const m = montarItem(e);
  if ('erro' in m) return falha(m.erro);
  return comando(`/itens/${id}`, 'PATCH', m.corpo, 'Item salvo.');
}

export async function pausarItem(id: string, ativo: boolean): Promise<ResultadoAgora> {
  await exigirUsuario('FORNECEDOR');
  if (!ehUuid(id)) return falha('Item inválido.');
  return comando(`/itens/${id}`, 'PATCH', { ativo }, ativo ? 'Item voltou ao cardápio.' : 'Item pausado.');
}

export async function removerItem(id: string): Promise<ResultadoAgora> {
  await exigirUsuario('FORNECEDOR');
  if (!ehUuid(id)) return falha('Item inválido.');
  return comando(`/itens/${id}`, 'DELETE', undefined, 'Item removido.');
}

// ---------- Pedidos ----------

async function acaoPedido(id: string, acao: 'aceitar' | 'recusar' | 'avancar' | 'cancelar', corpo: unknown, mensagem: string): Promise<ResultadoAgora> {
  await exigirUsuario('FORNECEDOR');
  if (!ehUuid(id)) return falha('Pedido inválido.');
  return comando(`/pedidos/${id}/${acao}`, 'POST', corpo, mensagem);
}

export async function aceitarPedido(id: string): Promise<ResultadoAgora> {
  return acaoPedido(id, 'aceitar', undefined, 'Pedido aceito.');
}

export async function avancarPedido(id: string): Promise<ResultadoAgora> {
  return acaoPedido(id, 'avancar', undefined, 'Status atualizado.');
}

export async function recusarPedido(id: string, motivo: string): Promise<ResultadoAgora> {
  const m = motivo.trim();
  if (m.length < 3 || m.length > 200) return falha('Diga o motivo da recusa (3 a 200 caracteres).');
  return acaoPedido(id, 'recusar', { motivo: m }, 'Pedido recusado.');
}

export async function cancelarPedido(id: string, motivo: string): Promise<ResultadoAgora> {
  const m = motivo.trim();
  if (m.length < 3 || m.length > 200) return falha('Diga o motivo do cancelamento (3 a 200 caracteres).');
  return acaoPedido(id, 'cancelar', { motivo: m }, 'Pedido cancelado.');
}

/** Avaliação rápida do fornecedor para o cliente de um pedido do Combina Agora concluído. */
export async function avaliarPedidoCliente(
  id: string,
  nota: number,
  etiquetas: string[],
  comentario?: string,
): Promise<ResultadoAgora> {
  await exigirUsuario('FORNECEDOR');
  if (!ehUuid(id)) return falha('Pedido inválido.');
  if (!Number.isInteger(nota) || nota < 1 || nota > 5) return falha('Escolha de 1 a 5 estrelas.');
  const texto = comentario?.trim();
  const r = await chamarApi<unknown>(`/agora/pedidos/${id}/avaliar`, {
    metodo: 'POST',
    corpo: {
      nota,
      etiquetas: etiquetas.slice(0, 3),
      ...(texto ? { comentario: texto.slice(0, 280) } : {}),
    },
  });
  if (!r.ok) return falha(r.erro ?? 'Não foi possível enviar a avaliação.');
  revalidatePath(CAMINHO);
  return { ok: true, mensagem: 'Avaliação enviada! Ela aparece quando o cliente avaliar ou em 72 h.' };
}

// ---------- Chamados e ofertas ----------

export async function responderChamado(id: string, valor: string): Promise<ResultadoAgora> {
  await exigirUsuario('FORNECEDOR');
  if (!ehUuid(id)) return falha('Chamado inválido.');
  const v = lerValorBRL(valor);
  if (v === null || Number(v) <= 0) return falha('Informe o valor que você aceita receber.');
  return comando(`/chamados/${id}/responder`, 'POST', { valor: v }, 'Resposta enviada. Se ninguém responder antes, o pedido é seu.');
}

export interface EntradaOferta {
  titulo: string;
  descricao: string;
  itemId: string;
  tipoDesconto: 'PRECO' | 'PERCENTUAL';
  valor: string;
  minimoPessoas: string;
  /** Validade em minutos (15 a 240). */
  validadeMin: number;
}

export async function criarOferta(e: EntradaOferta): Promise<ResultadoAgora> {
  await exigirUsuario('FORNECEDOR');
  const titulo = e.titulo.trim();
  if (titulo.length < 3 || titulo.length > 60) return falha('O título deve ter de 3 a 60 caracteres.');
  if (e.descricao.length > 200) return falha('A descrição deve ter até 200 caracteres.');
  if (e.itemId && !ehUuid(e.itemId)) return falha('Item inválido.');
  if (!Number.isInteger(e.validadeMin) || e.validadeMin < 15 || e.validadeMin > 240) return falha('A validade vai de 15 minutos a 4 horas.');
  const corpo: Record<string, unknown> = {
    titulo,
    descricao: e.descricao.trim() || null,
    itemId: e.itemId || null,
    validaAte: new Date(Date.now() + e.validadeMin * 60_000).toISOString(),
  };
  if (e.tipoDesconto === 'PERCENTUAL') {
    const pct = Number(e.valor);
    if (!Number.isInteger(pct) || pct < 1 || pct > 90) return falha('O desconto vai de 1% a 90%.');
    corpo.descontoPercentual = pct;
  } else {
    const preco = lerValorBRL(e.valor);
    if (preco === null || Number(preco) <= 0) return falha('Informe o preço promocional.');
    corpo.precoPromocional = preco;
  }
  if (e.minimoPessoas.trim()) {
    const min = Number(e.minimoPessoas);
    if (!Number.isInteger(min) || min < 1 || min > 500) return falha('Mínimo de pessoas inválido.');
    corpo.minimoPessoas = min;
  }
  return comando('/ofertas', 'POST', corpo, 'Oferta relâmpago no ar.');
}

export async function removerOferta(id: string): Promise<ResultadoAgora> {
  await exigirUsuario('FORNECEDOR');
  if (!ehUuid(id)) return falha('Oferta inválida.');
  return comando(`/ofertas/${id}`, 'DELETE', undefined, 'Oferta encerrada.');
}

// ---------- Críticas e elogios por item (f8-07) ----------

export async function carregarCriticas(): Promise<CriticasItens | null> {
  await exigirUsuario('FORNECEDOR');
  const r = await chamarApi<CriticasItens>('/fornecedor/avaliacoes-itens');
  return r.ok && r.dados ? { itens: r.dados.itens ?? [], avaliacoes: r.dados.avaliacoes ?? [] } : null;
}

export async function responderAvaliacao(id: string, resposta: string): Promise<ResultadoAgora> {
  await exigirUsuario('FORNECEDOR');
  if (!ehUuid(id)) return falha('Avaliação inválida.');
  const texto = resposta.trim();
  if (texto.length < 2 || texto.length > 500) return falha('A resposta deve ter de 2 a 500 caracteres.');
  const r = await chamarApi<unknown>(`/fornecedor/avaliacoes-itens/${id}/responder`, { metodo: 'POST', corpo: { resposta: texto } });
  if (!r.ok) return falha(r.erro ?? 'Não foi possível responder.');
  return { ok: true, mensagem: 'Resposta publicada.' };
}
