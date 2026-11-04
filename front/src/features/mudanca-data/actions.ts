'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { EstadoForm } from '@/types/auth';
import { lerValorBRL } from '@/lib/formatar';
import { enviar, exigirUsuario, exigirUuid, texto, textoOuUndefined } from '@/lib/servidor';

const DATA_HORA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** Organizador propõe a nova data (a API avisa cada fornecedor e abre o prazo de resposta). */
export async function solicitarMudancaData(eventoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  const campos = { novaData: texto(dados, 'novaData') };
  if (!DATA_HORA.test(campos.novaData)) return { erro: 'Informe a nova data e o horário.', campos };
  // O campo é horário de Brasília (UTC-3, sem horário de verão); a API recebe ISO em UTC.
  const data = new Date(`${campos.novaData}:00-03:00`);
  if (Number.isNaN(data.getTime()) || data.getTime() <= new Date().getTime()) return { erro: 'A nova data precisa estar no futuro.', campos };
  const r = await enviar(`/eventos/${eventoId}/solicitar-alteracao-data`, { metodo: 'POST', corpo: { novaData: data.toISOString() } });
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath(`/organizador/eventos/${eventoId}/mudar-data`);
  return { mensagem: 'Pedido enviado. Os fornecedores têm 72 horas para responder.' };
}

export async function confirmarMudancaData(eventoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  const r = await enviar(`/eventos/${eventoId}/confirmar-alteracao-data`, {
    metodo: 'POST',
    corpo: { aceitaCustoExtra: dados.get('aceitaCustoExtra') === 'on', cancelarIndisponiveis: dados.get('cancelarIndisponiveis') === 'on' },
  });
  if (!r.ok) return r.estado;
  revalidatePath(`/organizador/eventos/${eventoId}`, 'layout');
  redirect(`/organizador/eventos/${eventoId}?dataAlterada=1`);
}

export async function responderMudancaData(respostaId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  exigirUuid(respostaId);
  const campos = { situacao: texto(dados, 'situacao'), custoAdicional: texto(dados, 'custoAdicional'), observacao: texto(dados, 'observacao') };
  if (!['DISPONIVEL', 'DISPONIVEL_COM_CUSTO', 'INDISPONIVEL'].includes(campos.situacao)) return { erro: 'Escolha uma das opções.', campos };
  let custo: number | undefined;
  if (campos.situacao === 'DISPONIVEL_COM_CUSTO') {
    const v = lerValorBRL(campos.custoAdicional);
    if (v === null || Number(v) <= 0) return { erro: 'Informe o custo extra, como 250,00.', campos };
    custo = Number(v);
  }
  const r = await enviar(
    `/fornecedores/pedidos-mudanca-data/${respostaId}/responder`,
    { metodo: 'POST', corpo: { situacao: campos.situacao, custoAdicional: custo, observacao: textoOuUndefined(dados, 'observacao') } },
    'Este pedido não está mais aberto.',
  );
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath('/painel');
  return { mensagem: 'Resposta enviada. O organizador foi avisado.' };
}
