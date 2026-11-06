'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { chamarApi } from '@/lib/api';
import { ehUuid } from '@/lib/formatar';
import { exigirUsuario } from '@/lib/servidor';
import type {
  AtualizarDivisaoDTO,
  AvaliacaoItemDTO,
  ConvitePublico,
  CriarGrupoDTO,
  GrupoAgora,
  PresencaParticipante,
  ResumoReembolso,
} from '@/types/agora-grupo';
import type { EstadoForm } from '@/types/auth';

const NOME_COOKIE_CONVITE = (codigo: string) => `agora_convite_${codigo}`;

/**
 * Cria um grupo da galera a partir de pedido, chamado ou com 2 a 4 opções de fornecedor.
 */
export async function criarGrupoAgora(
  _estado: EstadoForm,
  dados: FormData,
): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');

  const titulo = (dados.get('titulo') as string)?.trim() ?? '';
  const pedidoId = (dados.get('pedidoId') as string)?.trim() || undefined;
  const chamadoId = (dados.get('chamadoId') as string)?.trim() || undefined;
  const prazoVotacaoMin = Number(dados.get('prazoVotacaoMin')) || 15;
  const empresa = dados.get('empresa') === 'on' || dados.get('empresa') === 'true';
  const nomeEmpresa = (dados.get('nomeEmpresa') as string)?.trim() || undefined;
  const limiteBruto = dados.get('limitePorPessoa');
  const limitePorPessoa = limiteBruto ? String(limiteBruto).replace(',', '.') : undefined;

  const opcoesBruto = dados.getAll('opcoes') as string[];
  const opcoes = opcoesBruto.filter((id) => ehUuid(id));

  if (titulo.length < 3) {
    return { erro: 'O título do grupo deve ter pelo menos 3 caracteres.' };
  }

  if (prazoVotacaoMin < 5 || prazoVotacaoMin > 60) {
    return { erro: 'O prazo de votação deve ser entre 5 e 60 minutos.' };
  }

  if (empresa && (!nomeEmpresa || nomeEmpresa.length < 2)) {
    return { erro: 'Informe o nome da empresa para o Happy Hour.' };
  }

  if (!pedidoId && !chamadoId && (opcoes.length < 2 || opcoes.length > 4)) {
    return { erro: 'Escolha de 2 a 4 opções de fornecedor para a votação.' };
  }

  const corpo: CriarGrupoDTO = {
    titulo,
    pedidoId,
    chamadoId,
    opcoes: opcoes.length > 0 ? opcoes : undefined,
    prazoVotacaoMin,
    empresa,
    nomeEmpresa,
    limitePorPessoa: limitePorPessoa ? Number(limitePorPessoa) : undefined,
  };

  const r = await chamarApi<{ id: string; codigo: string }>('/agora/grupos', {
    metodo: 'POST',
    corpo,
  });

  if (!r.ok || !r.dados) {
    return { erro: r.erro ?? 'Não foi possível criar o grupo da galera.' };
  }

  redirect(`/organizador/agora/grupos/${r.dados.id}`);
}

/**
 * Busca dados completos do grupo pelo id (para o organizador).
 */
export async function buscarGrupoAgora(id: string): Promise<GrupoAgora | null> {
  await exigirUsuario('ORGANIZADOR');
  if (!ehUuid(id)) return null;

  const r = await chamarApi<GrupoAgora>(`/agora/grupos/${id}`);
  return r.ok ? r.dados : null;
}

/**
 * Atualiza a divisão da conta do grupo (manual ou igual, e quem acertou).
 */
export async function atualizarDivisaoGrupoAgora(
  grupoId: string,
  dto: AtualizarDivisaoDTO,
): Promise<{ ok: boolean; erro?: string }> {
  await exigirUsuario('ORGANIZADOR');
  if (!ehUuid(grupoId)) return { ok: false, erro: 'ID do grupo inválido.' };

  const r = await chamarApi(`/agora/grupos/${grupoId}/divisao`, {
    metodo: 'PATCH',
    corpo: dto,
  });

  if (!r.ok) {
    return { ok: false, erro: r.erro ?? 'Não foi possível salvar a divisão da conta.' };
  }

  revalidatePath(`/organizador/agora/grupos/${grupoId}`);
  return { ok: true };
}

/**
 * Busca o resumo para reembolso de despesa em Happy Hour da empresa.
 */
export async function buscarResumoReembolsoAgora(
  grupoId: string,
): Promise<ResumoReembolso | null> {
  await exigirUsuario('ORGANIZADOR');
  if (!ehUuid(grupoId)) return null;

  const r = await chamarApi<ResumoReembolso>(`/agora/grupos/${grupoId}/resumo-reembolso`);
  return r.ok ? r.dados : null;
}

/**
 * Busca os dados públicos do convite pelo código URL-safe.
 * Se o participante já tiver token no cookie httpOnly, repassa à API.
 */
export async function buscarConvitePublico(codigo: string): Promise<ConvitePublico | null> {
  if (!codigo || codigo.length < 4) return null;

  const cookieStore = await cookies();
  const token = cookieStore.get(NOME_COOKIE_CONVITE(codigo))?.value;

  const r = await chamarApi<ConvitePublico>(`/agora/convite/${codigo}`, {
    headers: token ? { 'X-Participante': token } : undefined,
  });

  return r.ok ? r.dados : null;
}

/**
 * Convidado entra no grupo com só um apelido.
 * Recebe o token do participante e grava em cookie httpOnly assinado pelo BFF.
 */
export async function entrarConvitePublico(
  codigo: string,
  apelido: string,
): Promise<{ ok: boolean; erro?: string }> {
  const nome = apelido?.trim();
  if (!nome || nome.length < 2 || nome.length > 40) {
    return { ok: false, erro: 'O apelido deve ter entre 2 e 40 caracteres.' };
  }

  const r = await chamarApi<{ tokenParticipante: string; participante?: unknown }>(
    `/agora/convite/${codigo}/entrar`,
    {
      metodo: 'POST',
      corpo: { apelido: nome },
    },
  );

  if (!r.ok || !r.dados?.tokenParticipante) {
    return { ok: false, erro: r.erro ?? 'Não foi possível entrar no grupo.' };
  }

  // O token do participante fica em cookie httpOnly, nunca em localStorage.
  const cookieStore = await cookies();
  cookieStore.set(NOME_COOKIE_CONVITE(codigo), r.dados.tokenParticipante, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SEGURO !== 'false',
    path: '/',
    maxAge: 48 * 3600, // 48 horas de validade
  });

  revalidatePath(`/agora/convite/${codigo}`);
  return { ok: true };
}

/**
 * Participante vota numa opção de fornecedor do grupo.
 */
export async function votarOpcaoConvite(
  codigo: string,
  opcao: string,
): Promise<{ ok: boolean; erro?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get(NOME_COOKIE_CONVITE(codigo))?.value;

  if (!token) {
    return { ok: false, erro: 'Você precisa entrar no grupo com um apelido antes de votar.' };
  }

  const r = await chamarApi(`/agora/convite/${codigo}/voto`, {
    metodo: 'POST',
    corpo: { opcao },
    headers: { 'X-Participante': token },
  });

  if (!r.ok) {
    return { ok: false, erro: r.erro ?? 'Não foi possível registrar o seu voto.' };
  }

  revalidatePath(`/agora/convite/${codigo}`);
  return { ok: true };
}

/**
 * Participante marca presença ("VOU", "TALVEZ", "NAO_VOU") e preferência (até 80 chars).
 */
export async function marcarPresencaConvite(
  codigo: string,
  resposta: PresencaParticipante,
  preferencia?: string,
): Promise<{ ok: boolean; erro?: string }> {
  const cookieStore = await cookies();
  const token = cookieStore.get(NOME_COOKIE_CONVITE(codigo))?.value;

  if (!token) {
    return { ok: false, erro: 'Você precisa entrar no grupo com um apelido primeiro.' };
  }

  const pref = preferencia?.trim().slice(0, 80);

  const r = await chamarApi(`/agora/convite/${codigo}/presenca`, {
    metodo: 'POST',
    corpo: { resposta, preferencia: pref || undefined },
    headers: { 'X-Participante': token },
  });

  if (!r.ok) {
    return { ok: false, erro: r.erro ?? 'Não foi possível atualizar sua presença.' };
  }

  revalidatePath(`/agora/convite/${codigo}`);
  return { ok: true };
}

/**
 * Remove o cookie do participante (permitir sair ou trocar apelido).
 */
export async function sairConvitePublico(codigo: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(NOME_COOKIE_CONVITE(codigo));
  revalidatePath(`/agora/convite/${codigo}`);
}

/**
 * Avaliação de itens (serviços e pacotes) na contratação (adendo f8-07).
 */
export async function avaliarItensContratacao(
  contratacaoId: string,
  itens: AvaliacaoItemDTO[],
): Promise<{ ok: boolean; erro?: string }> {
  await exigirUsuario('ORGANIZADOR');
  if (!ehUuid(contratacaoId)) return { ok: false, erro: 'Contratação inválida.' };

  if (!itens || itens.length === 0) return { ok: true };

  const r = await chamarApi(`/contratacoes/${contratacaoId}/avaliar-itens`, {
    metodo: 'POST',
    corpo: { itens },
  });

  if (!r.ok) {
    return { ok: false, erro: r.erro ?? 'Não foi possível enviar as avaliações dos itens.' };
  }

  revalidatePath(`/organizador/contratacoes/${contratacaoId}`);
  return { ok: true };
}
