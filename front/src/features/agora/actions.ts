'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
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
import { chamarApi } from '@/lib/api';
import { ehUuid } from '@/lib/formatar';
import { exigirUsuario } from '@/lib/servidor';
import type {
  CategoriaAgora,
  ChamadoAgora,
  EtiquetaAvaliacaoCliente,
  LinhaCalculo,
  ModoAgora,
  PedidoAgora,
  RascunhoAgora,
  ResultadoCalculo,
} from '@/types/agora-cliente';
import { normalizarChamado, normalizarGrupo, normalizarPedido } from './normalizar';
import { ehCategoria, ehModo, ETIQUETAS_CLIENTE } from './rotulos';

/**
 * Server Actions do Combina Agora (cliente). Tudo passa pelo BFF: o token fica no cookie httpOnly do servidor do front.
 * O navegador só manda ids e quantidades; preço e total vêm sempre da API.
 */
type Resultado<T> = { ok: true; dados: T } | { ok: false; erro: string };

const falha = (erro?: string): { ok: false; erro: string } => ({ ok: false, erro: erro ?? 'Não foi possível concluir. Tente de novo.' });

export async function interpretarFrase(texto: string): Promise<Resultado<RascunhoAgora>> {
  await exigirUsuario('ORGANIZADOR');
  const limpo = String(texto ?? '').trim().slice(0, 300);
  if (limpo.length < 3) return falha('Escreva o que você quer, por exemplo "pizza e cerveja pra 8 em 1 hora".');
  const r = await chamarApi<RascunhoAgora & { textoOriginal?: string }>('/agora/interpretar', { metodo: 'POST', corpo: { texto: limpo } });
  if (!r.ok || !r.dados) return falha(r.erro);
  const d = r.dados;
  return {
    ok: true,
    dados: {
      texto: d.texto ?? d.textoOriginal ?? limpo,
      pessoas: typeof d.pessoas === 'number' ? d.pessoas : null,
      categorias: Array.isArray(d.categorias) ? d.categorias.filter(ehCategoria) : [],
      // Trecho da frase ("em 1 hora"); o navegador converte para ISO no fuso de quem pediu.
      horario: typeof d.horario === 'string' ? d.horario : null,
      modo: ehModo(d.modo) ? d.modo : null,
      combo: d.combo ?? null,
    },
  };
}

export async function calcularQuantidades(pessoas: number, horas: number, combo?: string): Promise<Resultado<ResultadoCalculo>> {
  await exigirUsuario('ORGANIZADOR');
  const p = Math.min(500, Math.max(1, Math.round(Number(pessoas) || 1)));
  const h = Math.min(24, Math.max(1, Math.round(Number(horas) || 1)));
  const r = await chamarApi<{ pessoas: number; horas: number; itens: Array<Partial<LinhaCalculo> & { id?: string; nome?: string }> }>('/agora/calcular', {
    metodo: 'POST',
    corpo: { pessoas: p, horas: h, ...(combo && /^[a-z0-9-]{1,40}$/.test(combo) ? { combo } : {}) },
  });
  if (!r.ok || !r.dados || !Array.isArray(r.dados.itens)) return falha(r.erro);
  const itens: LinhaCalculo[] = r.dados.itens.map((i, k) => ({
    chave: String(i.chave ?? i.id ?? k),
    rotulo: String(i.rotulo ?? i.nome ?? ''),
    quantidade: Number(i.quantidade) || 0,
    unidade: String(i.unidade ?? ''),
    categoria: ehCategoria(i.categoria) ? i.categoria : undefined,
  }));
  return { ok: true, dados: { pessoas: r.dados.pessoas, horas: r.dados.horas, itens } };
}

export interface NovoPedido {
  perfilFornecedorId: string;
  itens: Array<{ itemId: string; quantidade: number; observacao?: string }>;
  modo: ModoAgora;
  endereco?: string;
  bairroId?: string;
  horario?: string;
  pessoas?: number;
  observacao?: string;
  /** Cupom do carrinho; o servidor confere e calcula o desconto. */
  codigoCupom?: string;
}

export async function criarPedido(entrada: NovoPedido): Promise<Resultado<{ id: string }>> {
  await exigirUsuario('ORGANIZADOR');
  if (!ehUuid(entrada.perfilFornecedorId) || !ehModo(entrada.modo)) return falha('Pedido inválido.');
  const itens = (entrada.itens ?? [])
    .filter((i) => ehUuid(i.itemId) && Number.isInteger(i.quantidade) && i.quantidade > 0 && i.quantidade <= 999)
    .slice(0, 50)
    .map((i) => ({ itemId: i.itemId, quantidade: i.quantidade, ...(i.observacao?.trim() ? { observacao: i.observacao.trim().slice(0, 200) } : {}) }));
  if (itens.length === 0) return falha('O carrinho está vazio.');
  const corpo = {
    perfilFornecedorId: entrada.perfilFornecedorId,
    itens,
    modo: entrada.modo,
    ...(entrada.endereco?.trim() ? { endereco: entrada.endereco.trim().slice(0, 200) } : {}),
    ...(entrada.bairroId && ehUuid(entrada.bairroId) ? { bairroId: entrada.bairroId } : {}),
    ...(entrada.horario && !Number.isNaN(Date.parse(entrada.horario)) ? { horario: new Date(entrada.horario).toISOString() } : {}),
    ...(entrada.pessoas && Number.isInteger(entrada.pessoas) && entrada.pessoas > 0 ? { pessoas: Math.min(entrada.pessoas, 500) } : {}),
    ...(entrada.observacao?.trim() ? { observacao: entrada.observacao.trim().slice(0, 300) } : {}),
    ...(entrada.codigoCupom && /^[A-Z0-9]{4,16}$/.test(entrada.codigoCupom) ? { codigoCupom: entrada.codigoCupom } : {}),
  };
  const r = await chamarApi<{ id: string }>('/agora/pedidos', { metodo: 'POST', corpo });
  if (!r.ok || !r.dados?.id) return falha(r.erro);
  return { ok: true, dados: { id: r.dados.id } };
}

export async function lerPedido(id: string): Promise<PedidoAgora | null> {
  await exigirUsuario('ORGANIZADOR');
  if (!ehUuid(id)) return null;
  const r = await chamarApi<unknown>(`/agora/pedidos/${id}`);
  return r.ok ? normalizarPedido(r.dados) : null;
}

export async function cancelarPedido(id: string): Promise<Resultado<null>> {
  await exigirUsuario('ORGANIZADOR');
  if (!ehUuid(id)) return falha('Pedido inválido.');
  const r = await chamarApi(`/agora/pedidos/${id}/cancelar`, { metodo: 'POST', corpo: {} });
  return r.ok ? { ok: true, dados: null } : falha(r.erro);
}

export async function avaliarPedido(id: string, nota: number, etiquetas: string[], comentario?: string): Promise<Resultado<null>> {
  await exigirUsuario('ORGANIZADOR');
  if (!ehUuid(id) || !Number.isInteger(nota) || nota < 1 || nota > 5) return falha('Escolha de 1 a 5 estrelas.');
  const validas = [...new Set(etiquetas)].filter((e): e is EtiquetaAvaliacaoCliente => e in ETIQUETAS_CLIENTE).slice(0, 3);
  const r = await chamarApi(`/agora/pedidos/${id}/avaliar`, {
    metodo: 'POST',
    corpo: { nota, etiquetas: validas, ...(comentario?.trim() ? { comentario: comentario.trim().slice(0, 280) } : {}) },
  });
  return r.ok ? { ok: true, dados: null } : falha(r.status === 409 ? 'Este pedido já foi avaliado.' : r.erro);
}

/** Avaliação por item (f8-07), opcional, depois da avaliação geral. */
export async function avaliarItens(id: string, itens: Array<{ alvoId: string; nota: number; comentario?: string }>): Promise<Resultado<null>> {
  await exigirUsuario('ORGANIZADOR');
  if (!ehUuid(id)) return falha('Pedido inválido.');
  const validos = itens
    .filter((i) => ehUuid(i.alvoId) && Number.isInteger(i.nota) && i.nota >= 1 && i.nota <= 5)
    .slice(0, 50)
    .map((i) => ({ alvoId: i.alvoId, nota: i.nota, ...(i.comentario?.trim() ? { comentario: i.comentario.trim().slice(0, 280) } : {}) }));
  if (validos.length === 0) return { ok: true, dados: null };
  const r = await chamarApi(`/agora/pedidos/${id}/avaliar-itens`, { metodo: 'POST', corpo: { itens: validos } });
  return r.ok ? { ok: true, dados: null } : falha(r.status === 409 ? 'Esses itens já foram avaliados.' : r.erro);
}

export interface NovoChamado {
  descricao: string;
  categorias: CategoriaAgora[];
  pessoas?: number;
  horario?: string;
  bairroId?: string;
  orcamentoMaximo?: string;
  fornecedores: string[];
}

export async function criarChamado(entrada: NovoChamado): Promise<Resultado<{ id: string }>> {
  await exigirUsuario('ORGANIZADOR');
  const fornecedores = [...new Set(entrada.fornecedores)].filter(ehUuid);
  if (fornecedores.length < 2 || fornecedores.length > 8) return falha('Escolha de 2 a 8 fornecedores.');
  const descricao = String(entrada.descricao ?? '').trim().slice(0, 300);
  if (descricao.length < 3) return falha('Conte em poucas palavras o que você quer.');
  const categorias = (entrada.categorias ?? []).filter(ehCategoria).slice(0, 8);
  // Nomes de campo da API (f8-02): texto, numeroPessoas, horarioDesejado, fornecedorIds, orcamentoMaximo numérico.
  const corpo = {
    texto: descricao,
    categorias: categorias.length > 0 ? categorias : ['OUTROS'],
    fornecedorIds: fornecedores,
    ...(entrada.pessoas && Number.isInteger(entrada.pessoas) && entrada.pessoas > 0 ? { numeroPessoas: Math.min(entrada.pessoas, 500) } : {}),
    ...(entrada.horario && !Number.isNaN(Date.parse(entrada.horario)) ? { horarioDesejado: new Date(entrada.horario).toISOString() } : {}),
    ...(entrada.bairroId && ehUuid(entrada.bairroId) ? { bairroId: entrada.bairroId } : {}),
    ...(entrada.orcamentoMaximo && /^\d{1,7}(\.\d{1,2})?$/.test(entrada.orcamentoMaximo) ? { orcamentoMaximo: Number(entrada.orcamentoMaximo) } : {}),
  };
  const r = await chamarApi<{ id: string }>('/agora/chamados', { metodo: 'POST', corpo });
  if (!r.ok || !r.dados?.id) return falha(r.erro);
  return { ok: true, dados: { id: r.dados.id } };
}

export async function lerChamado(id: string): Promise<ChamadoAgora | null> {
  await exigirUsuario('ORGANIZADOR');
  if (!ehUuid(id)) return null;
  const r = await chamarApi<unknown>(`/agora/chamados/${id}`);
  return r.ok ? normalizarChamado(r.dados) : null;
}

export async function cancelarChamado(id: string): Promise<Resultado<null>> {
  await exigirUsuario('ORGANIZADOR');
  if (!ehUuid(id)) return falha('Pedido aberto inválido.');
  const r = await chamarApi(`/agora/chamados/${id}/cancelar`, { metodo: 'POST', corpo: {} });
  return r.ok ? { ok: true, dados: null } : falha(r.erro);
}

// ---------------------------------------------------------------- Galera (f8-06)

/** Código do convite da galera: 128 bits em hexadecimal. Qualquer outra coisa nem chega à API (nem vira nome de cookie). */
const CODIGO_GRUPO = /^[0-9a-f]{32}$/;

const NOME_COOKIE_CONVITE = (codigo: string) => `agora_convite_${codigo}`;
/** Id do participante (não é credencial: voto e presença seguem pelo token); só para achar "quem sou eu" na lista pública. */
const NOME_COOKIE_PARTICIPANTE = (codigo: string) => `agora_convite_${codigo}_id`;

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

  const r = await chamarApi<unknown>(`/agora/grupos/${id}`);
  return r.ok ? normalizarGrupo(r.dados) : null;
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

  // A API aceita só `itens` (o ValidationPipe recusa `manual`), com valor numérico e positivo quando vier.
  const itens = dto.itens.map((i) => {
    const valor = Number(i.valor);
    return { participanteId: i.participanteId, ...(valor > 0 ? { valor } : {}), ...(i.acertou !== undefined ? { acertou: i.acertou } : {}) };
  });
  const r = await chamarApi(`/agora/grupos/${grupoId}/divisao`, {
    metodo: 'PATCH',
    corpo: { itens },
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
  if (!CODIGO_GRUPO.test(codigo)) return null;

  const cookieStore = await cookies();
  const token = cookieStore.get(NOME_COOKIE_CONVITE(codigo))?.value;

  const r = await chamarApi<ConvitePublico>(`/agora/convite/${codigo}`, {
    headers: token ? { 'X-Participante': token } : undefined,
  });
  if (!r.ok || !r.dados) return null;

  // A API não devolve `meuParticipante`: acha pelo id guardado ao entrar (só com o token junto).
  const meuId = token ? cookieStore.get(NOME_COOKIE_PARTICIPANTE(codigo))?.value : undefined;
  const eu = meuId ? r.dados.participantes?.find((p) => p.id === meuId) : undefined;
  return { ...r.dados, meuParticipante: r.dados.meuParticipante ?? eu ?? null };
}

/**
 * Convidado entra no grupo com só um apelido.
 * Recebe o token do participante e grava em cookie httpOnly assinado pelo BFF.
 */
export async function entrarConvitePublico(
  codigo: string,
  apelido: string,
): Promise<{ ok: boolean; erro?: string }> {
  if (!CODIGO_GRUPO.test(codigo)) return { ok: false, erro: 'Convite inválido.' };
  const nome = apelido?.trim();
  if (!nome || nome.length < 2 || nome.length > 40) {
    return { ok: false, erro: 'O apelido deve ter entre 2 e 40 caracteres.' };
  }

  const r = await chamarApi<{ tokenParticipante: string; participanteId?: string }>(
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
  if (r.dados.participanteId) {
    cookieStore.set(NOME_COOKIE_PARTICIPANTE(codigo), r.dados.participanteId, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production' && process.env.COOKIE_SEGURO !== 'false',
      path: '/',
      maxAge: 48 * 3600,
    });
  }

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
  if (!CODIGO_GRUPO.test(codigo)) return { ok: false, erro: 'Convite inválido.' };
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
  if (!CODIGO_GRUPO.test(codigo)) return { ok: false, erro: 'Convite inválido.' };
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
  if (!CODIGO_GRUPO.test(codigo)) return;
  const cookieStore = await cookies();
  cookieStore.delete(NOME_COOKIE_CONVITE(codigo));
  cookieStore.delete(NOME_COOKIE_PARTICIPANTE(codigo));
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
