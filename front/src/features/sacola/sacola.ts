'use client';

import { useSyncExternalStore } from 'react';

/**
 * Sacola do app (uma por vez, de um fornecedor só, como nos apps de entrega). Fica no localStorage do aparelho.
 * Guarda nome e preço só para mostrar a barra e o painel: o total que vale é sempre o que a API calcula ao pedir.
 * O cardápio do Agora chama `adicionarNaSacola` / `alterarQuantidade`; a barra e o painel só leem.
 */
export interface ItemSacola {
  id: string;
  nome: string;
  /** Preço unitário em reais (número). */
  preco: number;
  quantidade: number;
  observacao?: string;
  fotoUrl?: string | null;
  /** Reserva de mesa (Agora): `quantidade` é o número de pessoas. */
  tipo?: 'RESERVA';
}

export interface Sacola {
  fornecedor: { id: string; nome: string; href: string } | null;
  itens: ItemSacola[];
  /** Horário da reserva de mesa ("20:00"), quando houver uma. */
  horarioReserva?: string;
}

const CHAVE = 'combina:sacola-v1';
const VAZIA: Sacola = { fornecedor: null, itens: [] };
const MAX_QTD = 99;
let atual: Sacola | null = null;
const ouvintes = new Set<() => void>();

const texto = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
// Só caminhos internos: nada de `//outro-site` nem `javascript:` vindo do armazenamento.
const caminhoInterno = (v: unknown) => (typeof v === 'string' && /^\/(?!\/)[\w\-./?=&%]*$/.test(v) ? v : '/');

function validar(bruto: unknown): Sacola {
  const j = bruto as Partial<Sacola> | null;
  if (!j || !Array.isArray(j.itens) || !j.fornecedor) return VAZIA;
  const itens: ItemSacola[] = [];
  for (const i of j.itens.slice(0, 50)) {
    const q = Number(i?.quantidade);
    const p = Number(i?.preco);
    if (!texto(i?.id, 64) || !Number.isInteger(q) || q < 1 || !Number.isFinite(p) || p < 0) continue;
    itens.push({ id: texto(i.id, 64), nome: texto(i.nome, 120) || 'Item', preco: p, quantidade: Math.min(q, MAX_QTD), observacao: texto(i.observacao, 200) || undefined, fotoUrl: caminhoInterno(i.fotoUrl) === '/' ? null : caminhoInterno(i.fotoUrl), ...(i.tipo === 'RESERVA' ? { tipo: 'RESERVA' as const } : {}) });
  }
  if (itens.length === 0) return VAZIA;
  const horario = typeof j.horarioReserva === 'string' && /^\d{2}:\d{2}$/.test(j.horarioReserva) ? j.horarioReserva : undefined;
  return { fornecedor: { id: texto(j.fornecedor.id, 64), nome: texto(j.fornecedor.nome, 120), href: caminhoInterno(j.fornecedor.href) }, itens, ...(horario ? { horarioReserva: horario } : {}) };
}

function ler(): Sacola {
  if (atual) return atual;
  try {
    const bruto = localStorage.getItem(CHAVE);
    atual = bruto ? validar(JSON.parse(bruto)) : VAZIA;
  } catch {
    atual = VAZIA;
  }
  return atual;
}

function gravar(nova: Sacola) {
  // Sem reserva na sacola, o horário dela não vale mais.
  const semHorario = nova.horarioReserva && !nova.itens.some((i) => i.tipo === 'RESERVA') ? { ...nova, horarioReserva: undefined } : nova;
  atual = nova.itens.length === 0 ? VAZIA : semHorario;
  try {
    if (atual.itens.length === 0) localStorage.removeItem(CHAVE);
    else localStorage.setItem(CHAVE, JSON.stringify(atual));
  } catch {
    /* sem armazenamento: a sacola vive só nesta aba */
  }
  ouvintes.forEach((o) => o());
}

function assinar(o: () => void) {
  ouvintes.add(o);
  // Outra aba mexeu na sacola: relê.
  const aoGuardar = (e: StorageEvent) => {
    if (e.key !== CHAVE) return;
    atual = null;
    o();
  };
  window.addEventListener('storage', aoGuardar);
  return () => {
    ouvintes.delete(o);
    window.removeEventListener('storage', aoGuardar);
  };
}

export function useSacola(): Sacola {
  return useSyncExternalStore(assinar, ler, () => VAZIA);
}

export function lerSacola(): Sacola {
  return ler();
}

/** Restaura um estado anterior (usado pelo "Desfazer"). */
export function restaurarSacola(s: Sacola) {
  gravar(s);
}

/**
 * Adiciona (ou soma) um item. Item de outro fornecedor troca a sacola inteira: quem chama mostra o toast com
 * "Desfazer" usando o estado devolvido.
 */
export function adicionarNaSacola(fornecedor: NonNullable<Sacola['fornecedor']>, item: ItemSacola): { anterior: Sacola; trocouFornecedor: boolean } {
  const anterior = ler();
  const trocou = Boolean(anterior.fornecedor && anterior.fornecedor.id !== fornecedor.id && anterior.itens.length > 0);
  const base = trocou ? [] : anterior.itens;
  const existe = base.find((i) => i.id === item.id && (i.observacao ?? '') === (item.observacao ?? ''));
  const itens = existe
    ? base.map((i) => (i === existe ? { ...i, quantidade: Math.min(i.quantidade + item.quantidade, MAX_QTD) } : i))
    : [...base, { ...item, quantidade: Math.min(item.quantidade, MAX_QTD) }];
  gravar({ fornecedor, itens, ...(trocou ? {} : { horarioReserva: anterior.horarioReserva }) });
  return { anterior, trocouFornecedor: trocou };
}

/** Muda a quantidade da linha `indice`; zero remove a linha. */
export function alterarQuantidade(indice: number, quantidade: number) {
  const s = ler();
  if (!s.itens[indice]) return;
  const itens = quantidade <= 0 ? s.itens.filter((_, i) => i !== indice) : s.itens.map((it, i) => (i === indice ? { ...it, quantidade: Math.min(quantidade, MAX_QTD) } : it));
  gravar({ ...s, itens });
}

/** Total de um item na sacola (somando as linhas com observações diferentes); 0 se a sacola é de outro fornecedor. */
export function quantidadeDoItem(s: Sacola, fornecedorId: string, itemId: string): number {
  if (s.fornecedor?.id !== fornecedorId) return 0;
  return s.itens.filter((i) => i.id === itemId).reduce((t, i) => t + i.quantidade, 0);
}

/**
 * Ajuste rápido pelo − / + do cartão: +1 soma na linha sem observação (ou cria); −1 tira da última linha do item.
 * Vindo de outro fornecedor, troca a sacola (quem chama oferece o "Desfazer" com `anterior`).
 */
export function mudarItem(fornecedor: NonNullable<Sacola['fornecedor']>, item: Omit<ItemSacola, 'quantidade'>, delta: 1 | -1): { anterior: Sacola; trocouFornecedor: boolean } {
  const anterior = ler();
  if (delta === 1) return adicionarNaSacola(fornecedor, { ...item, observacao: undefined, quantidade: 1 });
  if (anterior.fornecedor?.id !== fornecedor.id) return { anterior, trocouFornecedor: false };
  const i = anterior.itens.map((x) => x.id).lastIndexOf(item.id);
  if (i >= 0) alterarQuantidade(i, anterior.itens[i].quantidade - 1);
  return { anterior, trocouFornecedor: false };
}

/** Escolhe (ou desfaz, com `horario` vazio) a reserva de mesa: uma por sacola, com o número de pessoas. */
export function definirReserva(fornecedor: NonNullable<Sacola['fornecedor']>, item: Omit<ItemSacola, 'quantidade' | 'tipo'>, horario: string | undefined, pessoas: number): { anterior: Sacola; trocouFornecedor: boolean } {
  const anterior = ler();
  const trocou = Boolean(anterior.fornecedor && anterior.fornecedor.id !== fornecedor.id && anterior.itens.length > 0);
  const base = (trocou ? [] : anterior.itens).filter((i) => i.tipo !== 'RESERVA');
  if (!horario) gravar({ fornecedor, itens: base });
  else gravar({ fornecedor, itens: [...base, { ...item, tipo: 'RESERVA', quantidade: Math.min(Math.max(1, pessoas), MAX_QTD) }], horarioReserva: horario });
  return { anterior, trocouFornecedor: trocou };
}

export function limparSacola() {
  gravar(VAZIA);
}

// A reserva de mesa conta como 1 item (a quantidade dela é de pessoas).
export const totalItens = (s: Sacola) => s.itens.reduce((t, i) => t + (i.tipo === 'RESERVA' ? 1 : i.quantidade), 0);
export const totalValor = (s: Sacola) => s.itens.reduce((t, i) => t + i.quantidade * i.preco, 0);
export const formatarReais = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
