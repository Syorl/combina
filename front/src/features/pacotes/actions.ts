'use server';

import { revalidatePath } from 'next/cache';
import { chamarApi } from '@/lib/api';
import { ehUuid, lerValorBRL } from '@/lib/formatar';
import { enviar, exigirUsuario, exigirUuid, texto } from '@/lib/servidor';
import type { EstadoForm } from '@/types/auth';

const inteiroOuNada = (v: string): number | undefined | null => {
  if (!v) return undefined;
  const n = Number(v);
  return Number.isInteger(n) && n >= 0 ? n : null;
};

/** Lê e valida o formulário do pacote; os itens inclusos vêm um por linha. */
function lerPacote(dados: FormData): { corpo?: Record<string, unknown>; estado?: EstadoForm } {
  const campos = {
    nome: texto(dados, 'nome'),
    descricao: texto(dados, 'descricao'),
    precoAPartirDe: texto(dados, 'precoAPartirDe'),
    convidadosMin: texto(dados, 'convidadosMin'),
    convidadosMax: texto(dados, 'convidadosMax'),
    itensInclusos: texto(dados, 'itensInclusos'),
  };
  if (!campos.nome || campos.nome.length > 100) return { estado: { erro: 'Dê um nome de até 100 caracteres ao pacote.', campos } };
  if (!campos.descricao) return { estado: { erro: 'Descreva o que o pacote oferece.', campos } };
  const preco = lerValorBRL(campos.precoAPartirDe);
  if (!preco || Number(preco) <= 0) return { estado: { erro: 'Informe o preço "a partir de" (ex.: 2.500,00).', campos } };
  const min = inteiroOuNada(campos.convidadosMin);
  const max = inteiroOuNada(campos.convidadosMax);
  if (min === null || max === null || max === 0) return { estado: { erro: 'Convidados: use números inteiros (máximo a partir de 1).', campos } };
  if (min !== undefined && max !== undefined && max < min) return { estado: { erro: 'O máximo de convidados não pode ser menor que o mínimo.', campos } };
  const itens = campos.itensInclusos.split('\n').map((i) => i.trim()).filter(Boolean).slice(0, 30);
  return {
    corpo: {
      nome: campos.nome,
      descricao: campos.descricao,
      precoAPartirDe: Number(preco),
      ...(min !== undefined ? { convidadosMin: min } : {}),
      ...(max !== undefined ? { convidadosMax: max } : {}),
      itensInclusos: itens,
      ativo: dados.get('ativo') === 'on',
    },
  };
}

function revalidar() {
  revalidatePath('/fornecedor/pacotes');
  revalidatePath('/painel');
}

export async function criarPacote(ordem: number, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  const { corpo, estado } = lerPacote(dados);
  if (!corpo) return estado!;
  const r = await enviar('/fornecedores/me/pacotes', { metodo: 'POST', corpo: { ...corpo, ordem } }, 'Você já tem 10 pacotes, o máximo permitido.');
  if (!r.ok) return { ...r.estado, campos: Object.fromEntries([...dados.entries()].map(([k, v]) => [k, String(v)])) };
  revalidar();
  return { mensagem: 'Pacote criado.' };
}

export async function atualizarPacote(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  exigirUuid(id);
  const { corpo, estado } = lerPacote(dados);
  if (!corpo) return estado!;
  const r = await enviar(`/fornecedores/me/pacotes/${id}`, { metodo: 'PUT', corpo });
  if (!r.ok) return r.estado;
  revalidar();
  return { mensagem: 'Pacote salvo.' };
}

export async function alternarPacote(id: string, ativo: boolean, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  exigirUuid(id);
  const r = await enviar(`/fornecedores/me/pacotes/${id}`, { metodo: 'PUT', corpo: { ativo } });
  if (!r.ok) return r.estado;
  revalidar();
  return { mensagem: ativo ? 'Pacote ativado: já aparece na sua loja.' : 'Pacote pausado: saiu da sua loja.' };
}

export async function excluirPacote(id: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  exigirUuid(id);
  const r = await enviar(`/fornecedores/me/pacotes/${id}`, { metodo: 'DELETE' });
  if (!r.ok) return r.estado;
  revalidar();
  return {};
}

/** Grava a nova ordem (0, 1, 2...) só nos pacotes que mudaram de lugar. Devolve `ok` para a lista otimista desfazer. */
export async function reordenarPacotes(ids: string[], ordemAtual: Record<string, number>): Promise<{ ok: boolean; erro?: string }> {
  await exigirUsuario('FORNECEDOR');
  if (!Array.isArray(ids) || ids.length > 10 || !ids.every(ehUuid)) return { ok: false, erro: 'Ordem inválida.' };
  const mudaram = ids.map((id, ordem) => ({ id, ordem })).filter(({ id, ordem }) => ordemAtual[id] !== ordem);
  const respostas = await Promise.all(mudaram.map(({ id, ordem }) => chamarApi(`/fornecedores/me/pacotes/${id}`, { metodo: 'PUT', corpo: { ordem } })));
  revalidar();
  const falha = respostas.find((r) => !r.ok);
  return falha ? { ok: false, erro: falha.erro ?? 'Não foi possível salvar a nova ordem.' } : { ok: true };
}
