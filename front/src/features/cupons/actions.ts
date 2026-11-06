'use server';

import { revalidatePath } from 'next/cache';
import { chamarApi } from '@/lib/api';
import { ehUuid, lerValorBRL } from '@/lib/formatar';
import { exigirUsuario } from '@/lib/servidor';

export type Resultado<T> = { ok: true; dados: T } | { ok: false; erro: string };
const falha = (erro: string | undefined): { ok: false; erro: string } => ({ ok: false, erro: erro ?? 'Não foi possível concluir.' });

export type TipoDesconto = 'PERCENTUAL' | 'VALOR_FIXO';
export type EscopoCupom = 'AGORA' | 'PROPOSTAS' | 'AMBOS';

export interface Cupom {
  id: string;
  codigo: string;
  tipo: TipoDesconto;
  valor: string;
  minimoPedido: string | null;
  validoAte: string | null;
  limiteTotal: number | null;
  limitePorCliente: number | null;
  escopo: EscopoCupom;
  ativo: boolean;
  desativadoPeloAdmin: boolean;
  usos: number;
  descontoDado: string;
}

export interface PreviaCupom {
  codigo: string;
  desconto: string;
  base: string;
  total: string;
  descricao: string;
}

export interface CartaoFidelidade {
  ativo: boolean;
  pedidosNecessarios?: number;
  tipo?: TipoDesconto;
  valor?: string;
  descricao?: string;
  selos?: number;
  premioDisponivel?: boolean;
}

// ---------------------------------------------------------------- Cliente

/** Prévia do desconto no carrinho do Agora. O pedido recalcula tudo no servidor; isto só mostra o valor. */
export async function aplicarCupomAgora(codigo: string, perfilFornecedorId: string, subtotal: string): Promise<Resultado<PreviaCupom>> {
  await exigirUsuario('ORGANIZADOR');
  const cod = codigo.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,16}$/.test(cod) || !ehUuid(perfilFornecedorId)) return falha('Cupom inválido ou expirado.');
  const r = await chamarApi<PreviaCupom>('/cupons/validar', { metodo: 'POST', corpo: { codigo: cod, contexto: 'AGORA', perfilFornecedorId, subtotal } });
  return r.ok && r.dados ? { ok: true, dados: r.dados } : falha(r.status === 404 ? 'Cupom inválido ou expirado.' : r.erro);
}

/** Prévia do desconto sobre uma proposta que o organizador está prestes a aceitar. */
export async function aplicarCupomProposta(codigo: string, propostaId: string): Promise<Resultado<PreviaCupom>> {
  await exigirUsuario('ORGANIZADOR');
  const cod = codigo.trim().toUpperCase();
  if (!/^[A-Z0-9]{4,16}$/.test(cod) || !ehUuid(propostaId)) return falha('Cupom inválido ou expirado.');
  const r = await chamarApi<PreviaCupom>('/cupons/validar', { metodo: 'POST', corpo: { codigo: cod, contexto: 'PROPOSTAS', propostaId } });
  return r.ok && r.dados ? { ok: true, dados: r.dados } : falha(r.status === 404 ? 'Cupom inválido ou expirado.' : r.erro);
}

export async function meusCupons(): Promise<Cupom[]> {
  await exigirUsuario('ORGANIZADOR');
  const r = await chamarApi<Cupom[]>('/cupons/meus');
  return r.ok && Array.isArray(r.dados) ? r.dados : [];
}

export async function cartaoFidelidade(perfilFornecedorId: string): Promise<CartaoFidelidade> {
  await exigirUsuario('ORGANIZADOR');
  if (!ehUuid(perfilFornecedorId)) return { ativo: false };
  const r = await chamarApi<CartaoFidelidade>(`/fidelidade/fornecedores/${perfilFornecedorId}`);
  return r.ok && r.dados ? r.dados : { ativo: false };
}

// ---------------------------------------------------------------- Fornecedor

export interface EntradaCupom {
  codigo: string;
  tipo: TipoDesconto;
  valor: string;
  minimoPedido: string;
  /** AAAA-MM-DD (vale até o fim desse dia, no horário de Brasília). */
  validoAte: string;
  limiteTotal: string;
  limitePorCliente: string;
  escopo: EscopoCupom;
}

export async function criarCupom(e: EntradaCupom): Promise<Resultado<Cupom>> {
  await exigirUsuario('FORNECEDOR');
  const valor = lerValorBRL(e.valor);
  if (valor === null || Number(valor) <= 0) return falha('Informe o valor do desconto.');
  if (e.tipo === 'PERCENTUAL' && Number(valor) > 90) return falha('O desconto percentual vai até 90%.');
  const minimo = e.minimoPedido.trim() ? lerValorBRL(e.minimoPedido) : undefined;
  if (e.minimoPedido.trim() && minimo === null) return falha('Mínimo do pedido inválido.');
  const codigo = e.codigo.trim().toUpperCase();
  if (codigo && !/^[A-Z0-9]{4,16}$/.test(codigo)) return falha('O código deve ter de 4 a 16 letras ou números.');
  const limiteTotal = e.limiteTotal.trim() ? Number(e.limiteTotal) : undefined;
  const limitePorCliente = e.limitePorCliente.trim() ? Number(e.limitePorCliente) : undefined;
  if ((limiteTotal !== undefined && !Number.isInteger(limiteTotal)) || (limitePorCliente !== undefined && !Number.isInteger(limitePorCliente))) return falha('Os limites devem ser números inteiros.');
  if (e.validoAte && !/^\d{4}-\d{2}-\d{2}$/.test(e.validoAte)) return falha('Validade inválida.');
  const r = await chamarApi<Cupom>('/cupons/fornecedor', {
    metodo: 'POST',
    corpo: {
      ...(codigo ? { codigo } : {}),
      tipo: e.tipo,
      valor,
      ...(minimo ? { minimoPedido: minimo } : {}),
      ...(e.validoAte ? { validoAte: new Date(`${e.validoAte}T23:59:59-03:00`).toISOString() } : {}),
      ...(limiteTotal !== undefined ? { limiteTotal } : {}),
      ...(limitePorCliente !== undefined ? { limitePorCliente } : {}),
      escopo: e.escopo,
    },
  });
  if (!r.ok || !r.dados) return falha(r.status === 409 ? 'Esse código já está em uso. Escolha outro.' : r.erro);
  revalidatePath('/fornecedor/cupons');
  return { ok: true, dados: r.dados };
}

export async function alternarCupom(id: string, ativo: boolean): Promise<Resultado<null>> {
  await exigirUsuario('FORNECEDOR');
  if (!ehUuid(id)) return falha('Cupom inválido.');
  const r = await chamarApi<Cupom>(`/cupons/fornecedor/${id}`, { metodo: 'PATCH', corpo: { ativo } });
  if (!r.ok) return falha(r.erro);
  revalidatePath('/fornecedor/cupons');
  return { ok: true, dados: null };
}

export interface EntradaFidelidade {
  ativo: boolean;
  pedidosNecessarios: string;
  tipo: TipoDesconto;
  valor: string;
}

export async function salvarFidelidade(e: EntradaFidelidade): Promise<Resultado<null>> {
  await exigirUsuario('FORNECEDOR');
  const n = Number(e.pedidosNecessarios);
  const valor = lerValorBRL(e.valor);
  if (!Number.isInteger(n) || n < 2 || n > 50) return falha('Escolha de 2 a 50 pedidos para completar o cartão.');
  if (valor === null || Number(valor) <= 0) return falha('Informe o prêmio.');
  if (e.tipo === 'PERCENTUAL' && Number(valor) > 90) return falha('O desconto percentual vai até 90%.');
  const r = await chamarApi('/fidelidade/fornecedor', { metodo: 'POST', corpo: { ativo: e.ativo, pedidosNecessarios: n, tipo: e.tipo, valor } });
  if (!r.ok) return falha(r.erro);
  revalidatePath('/fornecedor/cupons');
  return { ok: true, dados: null };
}

// ---------------------------------------------------------------- Admin

export async function desativarCupomAdmin(id: string): Promise<Resultado<null>> {
  await exigirUsuario('ADMIN');
  if (!ehUuid(id)) return falha('Cupom inválido.');
  const r = await chamarApi(`/admin/cupons/${id}/desativar`, { metodo: 'POST' });
  if (!r.ok) return falha(r.erro);
  revalidatePath('/admin/cupons');
  return { ok: true, dados: null };
}
