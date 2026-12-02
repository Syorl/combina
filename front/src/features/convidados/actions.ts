'use server';

import { revalidatePath } from 'next/cache';
import type { EstadoForm } from '@/types/auth';
import type { ConviteDoConvidado } from '@/types/dominio';
import { chamarApi } from '@/lib/api';
import { enviar, exigirUsuario, exigirUuid, texto } from '@/lib/servidor';

const CODIGO = /^[A-Za-z0-9_-]{8,32}$/;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

const caminhoLista = (eventoId: string) => `/organizador/eventos/${eventoId}/convidados`;

function revalidar(eventoId: string): void {
  revalidatePath(caminhoLista(eventoId));
  revalidatePath(`/organizador/eventos/${eventoId}/checkin`);
}

function inteiro(dados: FormData, nome: string): number | undefined {
  const v = texto(dados, nome);
  if (v === '') return undefined;
  const n = Number(v);
  return Number.isInteger(n) ? n : Number.NaN;
}

function camposConvidado(dados: FormData) {
  return {
    nome: texto(dados, 'nome'),
    contato: texto(dados, 'contato'),
    grupo: texto(dados, 'grupo'),
    acompanhantesPermitidos: inteiro(dados, 'acompanhantesPermitidos') ?? 0,
    restricaoAlimentar: texto(dados, 'restricaoAlimentar'),
  };
}

export async function criarConvidado(eventoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  const campos = camposConvidado(dados);
  if (!campos.nome) return { erro: 'Informe o nome do convidado.', campos: { ...campos, acompanhantesPermitidos: String(campos.acompanhantesPermitidos) } };
  const corpo = {
    nome: campos.nome,
    acompanhantesPermitidos: campos.acompanhantesPermitidos,
    ...(campos.contato && { contato: campos.contato }),
    ...(campos.grupo && { grupo: campos.grupo }),
    ...(campos.restricaoAlimentar && { restricaoAlimentar: campos.restricaoAlimentar }),
  };
  const r = await enviar(`/eventos/${eventoId}/convidados`, { metodo: 'POST', corpo }, 'A lista já tem o máximo de convidados.');
  if (!r.ok) return { ...r.estado, campos: { ...campos, acompanhantesPermitidos: String(campos.acompanhantesPermitidos) } };
  revalidar(eventoId);
  return { mensagem: `${campos.nome} entrou na lista.` };
}

export async function atualizarConvidado(eventoId: string, convidadoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  exigirUuid(convidadoId);
  const campos = camposConvidado(dados);
  if (!campos.nome) return { erro: 'Informe o nome do convidado.' };
  const r = await enviar(`/eventos/${eventoId}/convidados/${convidadoId}`, {
    metodo: 'PATCH',
    corpo: {
      nome: campos.nome,
      contato: campos.contato || null,
      grupo: campos.grupo || null,
      acompanhantesPermitidos: campos.acompanhantesPermitidos,
      restricaoAlimentar: campos.restricaoAlimentar || null,
    },
  });
  if (!r.ok) return r.estado;
  revalidar(eventoId);
  return { mensagem: 'Convidado atualizado.' };
}

export async function removerConvidado(eventoId: string, convidadoId: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  exigirUuid(convidadoId);
  const r = await enviar(`/eventos/${eventoId}/convidados/${convidadoId}`, { metodo: 'DELETE' });
  if (!r.ok) return r.estado;
  revalidar(eventoId);
  return {};
}

export async function importarConvidados(eventoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  const conteudo = String(dados.get('texto') ?? '');
  if (conteudo.trim() === '') return { erro: 'Cole a lista ou escolha um arquivo CSV.' };
  if (conteudo.length > 200_000) return { erro: 'O texto é grande demais. Importe até 1000 linhas por vez.' };
  const r = await enviar(
    `/eventos/${eventoId}/convidados/importar`,
    { metodo: 'POST', corpo: { texto: conteudo } },
    'A lista passaria do máximo de 1000 convidados.',
  );
  if (!r.ok) return { ...r.estado, campos: { texto: conteudo } };
  const res = r.dados as { importados: number; erros: Array<{ linha: number; motivo: string }>; totalErros: number };
  revalidar(eventoId);
  if (res.totalErros > 0) {
    const linhas = res.erros.slice(0, 8).map((e) => `linha ${e.linha} (${e.motivo.toLowerCase()})`).join('; ');
    return {
      mensagem: `${res.importados} convidado(s) importado(s).`,
      erro: `${res.totalErros} linha(s) ficaram de fora: ${linhas}${res.totalErros > 8 ? '…' : ''}`,
    };
  }
  return { mensagem: `${res.importados} convidado(s) importado(s).` };
}

export async function salvarMensagemConvite(eventoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  const mensagem = texto(dados, 'mensagem');
  const r = await enviar(`/eventos/${eventoId}/convite`, { metodo: 'PUT', corpo: { mensagem: mensagem || null } });
  if (!r.ok) return { ...r.estado, campos: { mensagem } };
  revalidar(eventoId);
  return { mensagem: 'Mensagem do convite salva.' };
}

export async function enviarLembretesConvite(eventoId: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  const r = await enviar(`/eventos/${eventoId}/convidados/lembretes`, { metodo: 'POST' });
  if (!r.ok) return r.estado;
  const { enviados, falhas } = r.dados as { enviados: number; falhas: number };
  revalidar(eventoId);
  if (enviados === 0 && falhas === 0) return { mensagem: 'Ninguém para lembrar agora: quem tem e-mail já recebeu nas últimas 24 horas.' };
  return { mensagem: `${enviados} e-mail(s) enviado(s)${falhas ? `, ${falhas} falharam` : ''}.` };
}

export async function enviarRestricoesAoBuffet(eventoId: string, solicitacaoId: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  exigirUuid(solicitacaoId);
  const r = await enviar(`/eventos/${eventoId}/convidados/restricoes/enviar`, { metodo: 'POST', corpo: { solicitacaoId } });
  if (!r.ok) return r.estado;
  return { mensagem: 'Lista enviada no chat do buffet.' };
}

/** Novo link individual. O token só existe nesta resposta (a API guarda o hash). */
export async function gerarLinkConvidado(eventoId: string, convidadoId: string): Promise<{ link?: string; erro?: string }> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  exigirUuid(convidadoId);
  const r = await chamarApi<{ link: string }>(`/eventos/${eventoId}/convidados/${convidadoId}/link`, { metodo: 'POST' });
  if (!r.ok || !r.dados) return { erro: r.erro ?? 'Não foi possível gerar o link.' };
  return { link: r.dados.link };
}

// ---- Check-in ----------------------------------------------------------------------------------------------------------

export interface ResultadoCheckin {
  erro?: string;
  nome?: string;
  jaRegistrado?: boolean;
  resposta?: string;
  acompanhantes?: number;
}

export async function fazerCheckin(eventoId: string, alvo: { token?: string; convidadoId?: string }): Promise<ResultadoCheckin> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  const corpo = alvo.token
    ? TOKEN.test(alvo.token) ? { token: alvo.token } : null
    : alvo.convidadoId ? { convidadoId: exigirUuid(alvo.convidadoId) } : null;
  if (!corpo) return { erro: 'Este QR não é de um convite do Combina.' };
  const r = await chamarApi<{ convidado: { nome: string; resposta: string; acompanhantes: number }; jaRegistrado: boolean }>(
    `/eventos/${eventoId}/checkin`,
    { metodo: 'POST', corpo },
  );
  if (!r.ok || !r.dados) {
    return { erro: r.status === 404 ? 'Convidado não encontrado neste evento.' : (r.erro ?? 'Não foi possível registrar a chegada.') };
  }
  revalidar(eventoId);
  return {
    nome: r.dados.convidado.nome,
    jaRegistrado: r.dados.jaRegistrado,
    resposta: r.dados.convidado.resposta,
    acompanhantes: r.dados.convidado.acompanhantes,
  };
}

export async function desfazerCheckin(eventoId: string, convidadoId: string): Promise<{ erro?: string }> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  exigirUuid(convidadoId);
  const r = await chamarApi(`/eventos/${eventoId}/checkin/${convidadoId}`, { metodo: 'DELETE' });
  if (!r.ok) return { erro: r.erro ?? 'Não foi possível desfazer.' };
  revalidar(eventoId);
  return {};
}

// ---- Convite público (sem login) ------------------------------------------------------------------------------------------

export interface EstadoResposta extends EstadoForm {
  convite?: ConviteDoConvidado;
}

export async function responderConvite(codigo: string, token: string, _: EstadoResposta, dados: FormData): Promise<EstadoResposta> {
  if (!CODIGO.test(codigo) || !TOKEN.test(token)) return { erro: 'Convite inválido.' };
  const resposta = texto(dados, 'resposta');
  if (!['CONFIRMADO', 'TALVEZ', 'RECUSADO'].includes(resposta)) return { erro: 'Escolha se vai, talvez ou não vai.' };
  const acompanhantes = inteiro(dados, 'acompanhantes') ?? 0;
  if (Number.isNaN(acompanhantes) || acompanhantes < 0) return { erro: 'Número de acompanhantes inválido.' };
  const restricao = texto(dados, 'restricaoAlimentar').slice(0, 200);
  const r = await chamarApi<ConviteDoConvidado>(`/publico/convites/${codigo}/resposta`, {
    metodo: 'POST',
    corpo: { token, resposta, acompanhantes: resposta === 'RECUSADO' ? 0 : acompanhantes, restricaoAlimentar: restricao || null },
  });
  if (!r.ok || !r.dados) return { erro: r.status === 404 ? 'Este convite não está mais disponível.' : r.erro };
  revalidatePath(`/convite/${codigo}`);
  const msg = resposta === 'CONFIRMADO' ? 'Presença confirmada. Até lá!' : resposta === 'TALVEZ' ? 'Anotado: talvez.' : 'Resposta enviada. Obrigado por avisar.';
  return { mensagem: msg, convite: r.dados };
}
