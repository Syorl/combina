'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { EstadoForm } from '@/types/auth';
import { ehUuid, fimDoDia, lerValorBRL } from '@/lib/formatar';
import { enviar, exigirUsuario, exigirUuid, texto, textoOuUndefined } from '@/lib/servidor';

export async function criarSolicitacao(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  const campos = {
    eventoId: texto(dados, 'eventoId'),
    fornecedorId: texto(dados, 'fornecedorId'),
    servicoId: texto(dados, 'servicoId'),
    pacoteId: texto(dados, 'pacoteId'),
    mensagem: texto(dados, 'mensagem'),
  };
  if (!ehUuid(campos.eventoId)) return { erro: 'Escolha um dos seus eventos.', campos };
  if (!ehUuid(campos.fornecedorId) || (campos.servicoId && !ehUuid(campos.servicoId)) || (campos.pacoteId && !ehUuid(campos.pacoteId))) {
    return { erro: 'Fornecedor, serviço ou pacote inválido.', campos };
  }
  // Sem mensagem fixa para 409: a API distingue "já existe pedido" de "fornecedor sem disponibilidade nesta data".
  const r = await enviar('/solicitacoes', {
    metodo: 'POST',
    corpo: { ...campos, servicoId: textoOuUndefined(dados, 'servicoId'), pacoteId: textoOuUndefined(dados, 'pacoteId'), anexarMoodboard: dados.get('anexarMoodboard') === '1' },
  });
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath('/organizador/eventos');
  redirect(`/organizador/solicitacoes/${(r.dados as { id: string }).id}`);
}

export async function cancelarSolicitacao(id: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(id);
  const r = await enviar(`/solicitacoes/${id}/cancelar`, { metodo: 'POST' });
  if (!r.ok) return r.estado;
  revalidatePath(`/organizador/solicitacoes/${id}`);
  return {};
}

export async function recusarSolicitacao(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  exigirUuid(id);
  const r = await enviar(`/solicitacoes/${id}/recusar`, {
    metodo: 'POST',
    corpo: { motivo: textoOuUndefined(dados, 'motivo') },
  });
  if (!r.ok) return r.estado;
  revalidatePath(`/fornecedor/solicitacoes/${id}`);
  return {};
}

export async function enviarProposta(solicitacaoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  exigirUuid(solicitacaoId);
  const campos = {
    valor: texto(dados, 'valor'),
    percentualSinal: texto(dados, 'percentualSinal'),
    descricao: texto(dados, 'descricao'),
    validaAte: texto(dados, 'validaAte'),
  };
  const valor = lerValorBRL(campos.valor);
  if (valor === null || Number(valor) <= 0) return { erro: 'Informe um valor válido, como 1.234,56.', campos };
  const percentual = Number(campos.percentualSinal || '40');
  if (!Number.isInteger(percentual) || percentual < 30 || percentual > 50) return { erro: 'O sinal deve ser de 30% a 50% do valor.', campos };
  if (!campos.validaAte) return { erro: 'Informe até quando a proposta é válida.', campos };
  const r = await enviar(`/solicitacoes/${solicitacaoId}/propostas`, {
    metodo: 'POST',
    corpo: { valor: Number(valor), percentualSinal: percentual, descricao: campos.descricao, validaAte: fimDoDia(campos.validaAte) },
  });
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath(`/fornecedor/solicitacoes/${solicitacaoId}`);
  return { mensagem: 'Proposta enviada.' };
}

export async function recusarProposta(propostaId: string, solicitacaoId: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(propostaId);
  const r = await enviar(`/propostas/${propostaId}/recusar`, { metodo: 'POST' });
  if (!r.ok) return r.estado;
  revalidatePath(`/organizador/solicitacoes/${solicitacaoId}`);
  return {};
}

export async function aceitarProposta(propostaId: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(propostaId);
  const r = await enviar(
    `/propostas/${propostaId}/aceitar`,
    { metodo: 'POST' },
    'Esta proposta não está mais disponível para aceite.',
  );
  if (!r.ok) return r.estado;
  revalidatePath('/organizador/contratacoes');
  redirect(`/organizador/contratacoes/${(r.dados as { id: string }).id}`);
}
