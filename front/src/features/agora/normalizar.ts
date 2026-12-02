/**
 * Adaptadores das respostas reais da API do Agora (f8-01/02/03) para os tipos do front.
 * Ficam num lugar só para que mudanças de formato na API não se espalhem pelas telas.
 * Aceitam tanto o formato do contrato (`docs/combina-agora.md`) quanto o que a API devolve hoje.
 */
import type {
  CardapioAgora,
  ChamadoAgora,
  ComentarioItem,
  FornecedorAberto,
  ItemAgora,
  OfertaRelampago,
  PedidoAgora,
  SeloAgora,
  SeloItemAgora,
  StatusPedidoAgora,
  UltimoRepetivel,
} from '@/types/agora-cliente';
import type { GrupoAgora, PresencaParticipante } from '@/types/agora-grupo';
import { ehCategoria, ehModo } from './rotulos';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- entrada crua da API, validada campo a campo
type Cru = any;

const texto = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);
const numero = (v: unknown): number | null => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
const decimal = (v: unknown, padrao: string | null = null): string | null => (numero(v) === null ? padrao : Number(v).toFixed(2));
const lista = (d: unknown): Cru[] => (Array.isArray(d) ? d : Array.isArray((d as Cru)?.itens) ? (d as Cru).itens : Array.isArray((d as Cru)?.dados) ? (d as Cru).dados : []);
const SELOS: SeloAgora[] = ['RESPONDE_RAPIDO', 'SUPER_FORNECEDOR', 'ORGANIZADOR_CONFIAVEL'];
const selos = (v: unknown): SeloAgora[] => (Array.isArray(v) ? v.filter((s): s is SeloAgora => SELOS.includes(s)) : []);

export function normalizarAberto(f: Cru): FornecedorAberto | null {
  if (!f?.id || !f.nomeComercial) return null;
  return {
    id: String(f.id),
    nomeComercial: String(f.nomeComercial),
    logoUrl: texto(f.logoUrl),
    capaUrl: texto(f.capaUrl),
    categoria: texto(f.categoria),
    bairro: texto(f.bairroNome) ?? texto(f.bairro),
    distanciaKm: numero(f.distanciaKm),
    notaMedia: numero(f.notaMedia),
    totalAvaliacoes: numero(f.totalAvaliacoes) ?? 0,
    selos: selos(f.selos),
    tempoPreparoMin: numero(f.tempoPreparoMin) ?? numero(f.menorTempoPreparoMin),
    taxaEntrega: decimal(f.taxaEntrega, '0.00')!,
    pedidoMinimo: decimal(f.pedidoMinimo),
    fechaEm: texto(f.fechaEm) ?? '',
    entrega: f.entrega !== false,
    retirada: f.retirada !== false,
    raioKm: numero(f.raioKm) ?? undefined,
  };
}

export const normalizarAbertos = (d: unknown): FornecedorAberto[] => lista(d).map(normalizarAberto).filter((f): f is FornecedorAberto => f !== null);

function normalizarComentarios(v: unknown): ComentarioItem[] {
  return (Array.isArray(v) ? v : [])
    .filter((c: Cru) => c && numero(c.nota))
    .map((c: Cru) => ({ id: texto(c.id) ?? undefined, autor: texto(c.autor) ?? 'Cliente', nota: Math.min(5, Math.max(1, Math.round(Number(c.nota)))), comentario: texto(c.comentario), resposta: texto(c.resposta), criadoEm: String(c.criadoEm ?? '') }));
}

export function normalizarItem(i: Cru): ItemAgora | null {
  if (!i?.id || !i.nome || !ehCategoria(i.categoria)) return null;
  const vagas = numero(i.vagasPorHorario) ?? 0;
  const horarios = Array.isArray(i.horarios)
    ? i.horarios
        .map((h: Cru) => (typeof h === 'string' ? { horario: h, vagas } : h && typeof h.horario === 'string' ? { horario: h.horario, vagas: numero(h.vagas) ?? vagas } : null))
        .filter(Boolean)
    : [];
  const selosItem: SeloItemAgora[] = Array.isArray(i.selos) ? i.selos.filter((s: unknown) => s === 'MAIS_PEDIDO' || s === 'FAVORITO_GALERA') : [];
  if (i.seloMaisPedido && !selosItem.includes('MAIS_PEDIDO')) selosItem.push('MAIS_PEDIDO');
  if (i.seloFavoritoDaGalera && !selosItem.includes('FAVORITO_GALERA')) selosItem.push('FAVORITO_GALERA');
  return {
    id: String(i.id),
    nome: String(i.nome),
    descricao: texto(i.descricao),
    preco: decimal(i.preco, '0.00')!,
    unidade: texto(i.unidade) ?? 'un',
    fotoUrl: texto(i.fotoUrl),
    categoria: i.categoria,
    tempoPreparoMin: numero(i.tempoPreparoMin),
    estoque: numero(i.estoque) ?? numero(i.estoqueDia),
    tipo: i.tipo === 'RESERVA' ? 'RESERVA' : 'PRODUTO',
    horarios,
    notaMedia: numero(i.notaMedia),
    totalAvaliacoes: numero(i.totalAvaliacoes) ?? 0,
    selos: selosItem,
    comentarios: normalizarComentarios(i.comentarios ?? i.comentariosRecentes),
  };
}

/**
 * Cardápio: `{ fornecedor, itens }` (f8-01) ou só a lista de itens com agregados (f8-02, mesma rota).
 * Sem o fornecedor na resposta, usa o da lista de abertos (`reserva`).
 */
export function normalizarCardapio(d: Cru, id: string, reserva?: FornecedorAberto | null): CardapioAgora {
  const bruto = Array.isArray(d) ? null : d?.fornecedor;
  const base = (bruto ? normalizarAberto({ ...bruto, id: bruto.id ?? id }) : null) ?? reserva ?? null;
  const fornecedor = {
    ...(base ?? { id, nomeComercial: 'Fornecedor', logoUrl: null, distanciaKm: null, notaMedia: null, selos: [], tempoPreparoMin: null, taxaEntrega: '0.00', pedidoMinimo: null, fechaEm: '', entrega: true, retirada: true }),
    descricao: texto(bruto?.descricao),
    aberto: bruto ? bruto.abertoAgora !== false && bruto.aberto !== false : base ? true : undefined,
  };
  const itens = lista(Array.isArray(d) ? d : d?.itens).map(normalizarItem).filter((x): x is ItemAgora => x !== null);
  if (!fornecedor.tempoPreparoMin) {
    const tempos = itens.map((x) => x.tempoPreparoMin).filter((t): t is number => typeof t === 'number' && t > 0);
    if (tempos.length) fornecedor.tempoPreparoMin = Math.min(...tempos);
  }
  return { fornecedor, itens };
}

const STATUS: StatusPedidoAgora[] = ['AGUARDANDO', 'ACEITO', 'PREPARANDO', 'A_CAMINHO', 'PRONTO', 'CONCLUIDO', 'RECUSADO', 'EXPIRADO', 'CANCELADO'];
const ehStatus = (s: unknown): s is StatusPedidoAgora => STATUS.includes(s as StatusPedidoAgora);

export function normalizarPedido(p: Cru): PedidoAgora | null {
  if (!p?.id || !ehStatus(p.status)) return null;
  const f = p.fornecedor ?? p.perfilFornecedor ?? {};
  return {
    id: String(p.id),
    status: p.status,
    modo: ehModo(p.modo) ? p.modo : 'RETIRADA',
    fornecedor: { id: String(f.id ?? p.perfilFornecedorId ?? ''), nomeComercial: texto(f.nomeComercial) ?? 'Fornecedor', logoUrl: texto(f.logoUrl) },
    itens: (Array.isArray(p.itens) ? p.itens : []).map((i: Cru) => ({
      itemId: texto(i.itemId) ?? texto(i.itemAgoraId),
      nome: texto(i.nome) ?? 'Item',
      quantidade: numero(i.quantidade) ?? 1,
      precoUnitario: decimal(i.precoUnitario, '0.00')!,
      observacao: texto(i.observacao),
    })),
    subtotal: decimal(p.subtotal) ?? undefined,
    taxaEntrega: decimal(p.taxaEntrega, '0.00')!,
    total: decimal(p.total, '0.00')!,
    desconto: decimal(p.desconto, '0.00')!,
    descontoFidelidade: decimal(p.descontoFidelidade, '0.00')!,
    pessoas: numero(p.pessoas) ?? numero(p.numeroPessoas),
    horario: texto(p.horario) ?? texto(p.horarioDesejado),
    endereco: texto(p.endereco),
    bairro: texto(p.bairro?.nome) ?? texto(p.bairro),
    observacao: texto(p.observacao),
    motivo: texto(p.motivo) ?? texto(p.motivoRecusa) ?? texto(p.motivoCancelamento),
    criadoEm: String(p.criadoEm ?? ''),
    expiraEm: texto(p.expiraEm),
    historico: (Array.isArray(p.historico) ? p.historico : [])
      .map((h: Cru) => ({ status: h.status ?? h.statusNovo, em: String(h.em ?? h.criadoEm ?? ''), por: texto(h.por) ?? texto(h.autorDescricao) }))
      .filter((h: Cru) => ehStatus(h.status)),
    avaliado: Boolean(p.avaliado ?? p.avaliadoPorMim ?? p.minhaAvaliacao),
    chamadoId: texto(p.chamadoId) ?? texto(p.chamadoOrigemId),
  };
}

export const normalizarPedidos = (d: unknown): PedidoAgora[] => lista(d).map(normalizarPedido).filter((p): p is PedidoAgora => p !== null);

export function normalizarOferta(o: Cru): OfertaRelampago | null {
  const fid = o?.perfilFornecedorId ?? o?.fornecedor?.id;
  if (!o?.id || !fid || !o.validaAte) return null;
  return {
    id: String(o.id),
    titulo: texto(o.titulo) ?? 'Oferta',
    descricao: texto(o.descricao),
    perfilFornecedorId: String(fid),
    nomeFornecedor: texto(o.nomeFornecedor) ?? texto(o.fornecedor?.nomeComercial) ?? '',
    logoUrl: texto(o.logoUrl) ?? texto(o.fornecedor?.logoUrl),
    itemId: texto(o.itemId) ?? texto(o.item?.id),
    precoPromocional: decimal(o.precoPromocional),
    percentualDesconto: numero(o.percentualDesconto) ?? numero(o.descontoPercentual),
    precoOriginal: decimal(o.precoOriginal ?? o.item?.precoOriginal),
    minimoPessoas: numero(o.minimoPessoas),
    validaAte: String(o.validaAte),
    distanciaKm: numero(o.distanciaKm ?? o.fornecedor?.distanciaKm),
  };
}

export const normalizarOfertas = (d: unknown): OfertaRelampago[] => lista(d).map(normalizarOferta).filter((o): o is OfertaRelampago => o !== null);

export function normalizarUltimo(u: Cru): UltimoRepetivel | null {
  if (!u || !Array.isArray(u.itens) || u.itens.length === 0) return null;
  const fid = u.fornecedor?.id ?? u.perfilFornecedorId;
  if (!fid) return null;
  return {
    pedidoOriginalId: String(u.pedidoOriginalId ?? ''),
    fornecedor: { id: String(fid), nomeComercial: texto(u.fornecedor?.nomeComercial) ?? texto(u.nomeFornecedor) ?? 'Fornecedor', logoUrl: texto(u.fornecedor?.logoUrl) ?? texto(u.logoUrl), aberto: u.fornecedorAbertoAgora ?? u.fornecedor?.aberto },
    modo: ehModo(u.modo) ? u.modo : 'RETIRADA',
    itens: u.itens
      .filter((i: Cru) => i?.itemId)
      .map((i: Cru) => ({ itemId: String(i.itemId), nome: texto(i.nome) ?? 'Item', quantidade: numero(i.quantidade) ?? numero(i.quantidadeOriginal) ?? 1, preco: decimal(i.preco ?? i.precoAtual, '0.00')!, ativo: i.ativo !== false })),
  };
}

export function normalizarChamado(c: Cru): ChamadoAgora | null {
  if (!c?.id || !c.status) return null;
  const respostas = Array.isArray(c.convidados) ? c.convidados : Array.isArray(c.respostas) ? c.respostas : [];
  const pedido = Array.isArray(c.pedidosGerados) ? c.pedidosGerados[0] : null;
  return {
    id: String(c.id),
    status: ['ABERTO', 'ATENDIDO', 'EXPIRADO', 'CANCELADO'].includes(c.status) ? c.status : 'ABERTO',
    descricao: texto(c.descricao) ?? texto(c.texto) ?? '',
    categorias: Array.isArray(c.categorias) ? c.categorias.filter(ehCategoria) : [],
    pessoas: numero(c.pessoas) ?? numero(c.numeroPessoas),
    horario: texto(c.horario) ?? texto(c.horarioDesejado),
    orcamentoMaximo: decimal(c.orcamentoMaximo),
    criadoEm: String(c.criadoEm ?? ''),
    expiraEm: String(c.expiraEm ?? ''),
    convidados: respostas.map((r: Cru) => ({
      perfilFornecedorId: String(r.perfilFornecedorId ?? r.perfilFornecedor?.id ?? ''),
      nomeComercial: texto(r.nomeComercial) ?? texto(r.perfilFornecedor?.nomeComercial) ?? 'Fornecedor',
      valor: decimal(r.valor),
      respondidoEm: texto(r.respondidoEm),
      visto: Boolean(r.visto ?? r.visualizadoEm ?? r.respondidoEm),
      vencedor: Boolean(r.vencedor ?? r.venceu ?? (c.fornecedorVencedorId && c.fornecedorVencedorId === (r.perfilFornecedorId ?? r.perfilFornecedor?.id))),
    })),
    pedidoId: texto(c.pedidoId) ?? texto(pedido?.id),
  };
}

const PRESENCAS: PresencaParticipante[] = ['VOU', 'TALVEZ', 'NAO_VOU'];

/**
 * `GET /agora/grupos/:id` devolve as opções planas (`nomeComercial`, `logoUrl`, `votos`), o total em `pedido.total` e
 * não manda `criadoEm`; o painel trabalha com `fornecedor{}`/`totalVotos`. Data de criação = expiraEm − prazo.
 */
export function normalizarGrupo(d: Cru): GrupoAgora | null {
  if (!d?.id || !d.codigo) return null;
  const prazo = numero(d.prazoVotacaoMin) ?? 15;
  const expiraEm = texto(d.expiraEm) ?? new Date().toISOString();
  const fim = new Date(expiraEm).getTime();
  const criadoEm = texto(d.criadoEm) ?? (Number.isNaN(fim) ? new Date().toISOString() : new Date(fim - prazo * 60_000).toISOString());
  const grupoId = String(d.id);
  return {
    id: grupoId,
    codigo: String(d.codigo),
    organizadorId: texto(d.organizadorId) ?? '',
    titulo: texto(d.titulo) ?? 'Link da Galera',
    pedidoId: texto(d.pedidoId) ?? texto(d.pedido?.id),
    chamadoId: texto(d.chamadoId),
    prazoVotacaoMin: prazo,
    expiraEm,
    empresa: d.empresa === true,
    nomeEmpresa: texto(d.nomeEmpresa),
    limitePorPessoa: decimal(d.limitePorPessoa),
    divisaoManual: d.divisaoManual ?? null,
    totalPedido: decimal(d.totalPedido ?? d.pedido?.total),
    opcoes: lista(d.opcoes).map((o: Cru) => ({
      id: String(o.id),
      grupoId,
      perfilFornecedorId: String(o.perfilFornecedorId ?? o.fornecedor?.id ?? ''),
      fornecedor: {
        id: String(o.fornecedor?.id ?? o.perfilFornecedorId ?? ''),
        nomeComercial: String(o.fornecedor?.nomeComercial ?? o.nomeComercial ?? 'Fornecedor'),
        fotoUrl: texto(o.fornecedor?.fotoUrl) ?? texto(o.logoUrl),
        notaMedia: numero(o.fornecedor?.notaMedia ?? o.notaMedia),
        distanciaKm: numero(o.fornecedor?.distanciaKm ?? o.distanciaKm),
      },
      totalVotos: numero(o.totalVotos ?? o.votos) ?? 0,
    })),
    participantes: lista(d.participantes).map((p: Cru) => ({
      id: String(p.id),
      grupoId,
      apelido: String(p.apelido ?? ''),
      opcaoVotadaId: texto(p.opcaoVotadaId),
      presenca: PRESENCAS.includes(p.presenca) ? p.presenca : null,
      preferencia: texto(p.preferencia),
      valorIndividual: decimal(p.valorIndividual),
      acertou: p.acertou === true,
      criadoEm: texto(p.criadoEm) ?? criadoEm,
    })),
    criadoEm,
    atualizadoEm: texto(d.atualizadoEm) ?? criadoEm,
  };
}
