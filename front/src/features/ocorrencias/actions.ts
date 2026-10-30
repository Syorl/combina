'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { EstadoForm } from '@/types/auth';
import { TIPOS_OCORRENCIA } from '@/lib/formatar';
import { enviar, exigirUsuario, exigirUuid, texto, textoOuUndefined } from '@/lib/servidor';

type Visao = 'organizador' | 'fornecedor';

export async function abrirOcorrencia(visao: Visao, contratacaoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario(visao === 'organizador' ? 'ORGANIZADOR' : 'FORNECEDOR');
  exigirUuid(contratacaoId);
  const campos = { tipo: texto(dados, 'tipo'), descricao: texto(dados, 'descricao'), evidenciasTexto: texto(dados, 'evidenciasTexto') };
  if (!(campos.tipo in TIPOS_OCORRENCIA)) return { erro: 'Escolha o tipo da ocorrência.', campos };
  if (campos.descricao.length < 10 || campos.descricao.length > 600) return { erro: 'Descreva o que aconteceu (de 10 a 600 caracteres).', campos };
  const r = await enviar(
    `/contratacoes/${contratacaoId}/ocorrencias`,
    { metodo: 'POST', corpo: { tipo: campos.tipo, descricao: campos.descricao, evidenciasTexto: textoOuUndefined(dados, 'evidenciasTexto') } },
    'Já existe uma ocorrência aberta para esta contratação.',
  );
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath(`/${visao}/contratacoes/${contratacaoId}`);
  redirect(`/ocorrencias/${(r.dados as { id: string }).id}`);
}

export async function responderOcorrencia(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR', 'FORNECEDOR');
  exigirUuid(id);
  const resposta = texto(dados, 'resposta');
  if (resposta.length < 5 || resposta.length > 1000) return { erro: 'Escreva a resposta (de 5 a 1000 caracteres).', campos: { resposta } };
  const r = await enviar(`/ocorrencias/${id}/resposta`, { metodo: 'POST', corpo: { resposta } }, 'Esta ocorrência já foi respondida.');
  if (!r.ok) return { ...r.estado, campos: { resposta } };
  revalidatePath(`/ocorrencias/${id}`);
  return { mensagem: 'Resposta enviada. A equipe do Combina vai analisar.' };
}

export async function decidirOcorrencia(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ADMIN');
  exigirUuid(id);
  const campos = { decisao: texto(dados, 'decisao'), percentualReembolso: texto(dados, 'percentualReembolso'), justificativa: texto(dados, 'justificativa') };
  if (!['LIBERAR_FORNECEDOR', 'REEMBOLSO_INTEGRAL', 'ACORDO_PARCIAL'].includes(campos.decisao)) return { erro: 'Escolha a decisão.', campos };
  if (campos.justificativa.length < 5 || campos.justificativa.length > 1000) return { erro: 'Escreva a justificativa (de 5 a 1000 caracteres).', campos };
  let percentual: number | undefined;
  if (campos.decisao === 'ACORDO_PARCIAL') {
    percentual = Number(campos.percentualReembolso);
    if (!Number.isInteger(percentual) || percentual < 1 || percentual > 99) return { erro: 'No acordo parcial, informe o percentual de reembolso (1 a 99).', campos };
  }
  const r = await enviar(
    `/admin/ocorrencias/${id}/decidir`,
    { metodo: 'POST', corpo: { decisao: campos.decisao, percentualReembolso: percentual, justificativa: campos.justificativa } },
    'Esta ocorrência já foi decidida.',
  );
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath('/admin/ocorrencias');
  return { mensagem: 'Decisão registrada. As duas partes foram avisadas.' };
}
