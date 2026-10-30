'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { EstadoForm } from '@/types/auth';
import { CATEGORIAS, deInputDataHora, lerValorBRL } from '@/lib/formatar';
import { enviar, exigirUsuario, exigirUuid, texto } from '@/lib/servidor';

const base = (eventoId: string) => `/organizador/eventos/${eventoId}/orcamento`;

export async function definirOrcamento(eventoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  const campos: Record<string, string> = { teto: texto(dados, 'teto') };
  const teto = lerValorBRL(campos.teto);
  if (teto === null) return { erro: 'Informe o teto total no formato 1.234,56.', campos };

  const categorias: Array<{ categoria: string; teto: number }> = [];
  for (const categoria of Object.keys(CATEGORIAS)) {
    const bruto = texto(dados, `teto_${categoria}`);
    campos[`teto_${categoria}`] = bruto;
    if (!bruto) continue;
    const valor = lerValorBRL(bruto);
    if (valor === null) return { erro: `Teto inválido em ${CATEGORIAS[categoria as keyof typeof CATEGORIAS]}. Use o formato 1.234,56.`, campos };
    categorias.push({ categoria, teto: Number(valor) });
  }

  const r = await enviar(`/eventos/${eventoId}/orcamento`, { metodo: 'PUT', corpo: { teto: Number(teto), categorias } });
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath(base(eventoId));
  return { mensagem: 'Orçamento salvo.' };
}

function lerGasto(dados: FormData): { campos: Record<string, string>; erro?: string; corpo?: Record<string, unknown> } {
  const campos = {
    descricao: texto(dados, 'descricao'),
    categoria: texto(dados, 'categoria'),
    valor: texto(dados, 'valor'),
    data: texto(dados, 'data'),
  };
  const valor = lerValorBRL(campos.valor);
  if (valor === null || Number(valor) <= 0) return { campos, erro: 'Informe um valor válido, como 1.234,56.' };
  if (!campos.data) return { campos, erro: 'Informe a data do gasto.' };
  return {
    campos,
    corpo: { descricao: campos.descricao, categoria: campos.categoria, valor: Number(valor), data: deInputDataHora(`${campos.data}T12:00`) },
  };
}

export async function criarGasto(eventoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  const { campos, erro, corpo } = lerGasto(dados);
  if (erro) return { erro, campos };
  const r = await enviar(`/eventos/${eventoId}/gastos`, { metodo: 'POST', corpo });
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath(base(eventoId));
  redirect(base(eventoId));
}

export async function atualizarGasto(eventoId: string, gastoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  exigirUuid(gastoId);
  const { campos, erro, corpo } = lerGasto(dados);
  if (erro) return { erro, campos };
  const r = await enviar(`/eventos/${eventoId}/gastos/${gastoId}`, { metodo: 'PATCH', corpo });
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath(base(eventoId));
  redirect(base(eventoId));
}

export async function excluirGasto(eventoId: string, gastoId: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  exigirUuid(gastoId);
  const r = await enviar(`/eventos/${eventoId}/gastos/${gastoId}`, { metodo: 'DELETE' });
  if (!r.ok) return r.estado;
  revalidatePath(base(eventoId));
  return {};
}
