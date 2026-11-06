'use client';

import { useSyncExternalStore } from 'react';

/**
 * Carrinho do Agora: um por fornecedor, guardado no sessionStorage da aba (some ao fechar).
 * Guarda só ids e quantidades: preço e total sempre vêm da API ao pedir.
 */
export interface Carrinho {
  itens: Record<string, number>;
  /** Horário escolhido para itens de reserva ("20:00"). */
  horarioReserva?: string;
}

const VAZIO: Carrinho = { itens: {} };
const cache = new Map<string, Carrinho>();
const ouvintes = new Set<() => void>();
const chave = (fornecedorId: string) => `combina:agora:carrinho:${fornecedorId}`;

function ler(fornecedorId: string): Carrinho {
  const c = cache.get(fornecedorId);
  if (c) return c;
  let valor = VAZIO;
  try {
    const bruto = sessionStorage.getItem(chave(fornecedorId));
    if (bruto) {
      const j = JSON.parse(bruto) as Carrinho;
      const itens: Record<string, number> = {};
      for (const [id, q] of Object.entries(j.itens ?? {})) if (/^[0-9a-f-]{36}$/i.test(id) && Number.isInteger(q) && q > 0) itens[id] = Math.min(q, 999);
      valor = { itens, horarioReserva: typeof j.horarioReserva === 'string' ? j.horarioReserva : undefined };
    }
  } catch {
    /* sem armazenamento: carrinho só em memória */
  }
  cache.set(fornecedorId, valor);
  return valor;
}

export function gravarCarrinho(fornecedorId: string, novo: Carrinho) {
  cache.set(fornecedorId, novo);
  try {
    if (Object.keys(novo.itens).length === 0) sessionStorage.removeItem(chave(fornecedorId));
    else sessionStorage.setItem(chave(fornecedorId), JSON.stringify(novo));
  } catch {
    /* ignora */
  }
  ouvintes.forEach((o) => o());
}

export function useCarrinho(fornecedorId: string): [Carrinho, (f: (c: Carrinho) => Carrinho) => void] {
  const atual = useSyncExternalStore(
    (o) => {
      ouvintes.add(o);
      return () => void ouvintes.delete(o);
    },
    () => ler(fornecedorId),
    () => VAZIO,
  );
  return [atual, (f) => gravarCarrinho(fornecedorId, f(ler(fornecedorId)))];
}
