import { Injectable } from '@nestjs/common';
import { CategoriaServico, Prisma, RespostaConvidado, StatusContratacao } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import type { LinhaConvidado } from '../util/importacao';

/** Quantos links ativos um convidado pode ter; ao passar disso, os mais antigos deixam de valer. */
export const MAXIMO_TOKENS_POR_CONVIDADO = 10;

export const SELECT_CONVIDADO = {
  id: true,
  nome: true,
  contato: true,
  grupo: true,
  acompanhantesPermitidos: true,
  acompanhantes: true,
  restricaoAlimentar: true,
  resposta: true,
  respondidoEm: true,
  checkinEm: true,
  lembreteEnviadoEm: true,
  criadoEm: true,
} as const satisfies Prisma.ConvidadoSelect;

export type ConvidadoLista = Prisma.ConvidadoGetPayload<{ select: typeof SELECT_CONVIDADO }>;

/** Campos do evento que o convite público pode mostrar (endereço só sai para quem confirmou). */
export const SELECT_EVENTO_CONVITE = {
  id: true,
  nome: true,
  tipoEvento: true,
  data: true,
  horarioInicio: true,
  horarioFim: true,
  bairro: true,
  cidade: true,
  uf: true,
  endereco: true,
  status: true,
  conviteCodigo: true,
  conviteMensagem: true,
} as const satisfies Prisma.EventoSelect;

export type EventoConvite = Prisma.EventoGetPayload<{ select: typeof SELECT_EVENTO_CONVITE }>;

@Injectable()
export class ConvidadosRepository {
  constructor(private readonly prisma: PrismaService) {}

  buscarEventoConvite(eventoId: string): Promise<EventoConvite | null> {
    return this.prisma.evento.findUnique({ where: { id: eventoId }, select: SELECT_EVENTO_CONVITE });
  }

  buscarEventoPorCodigo(codigo: string): Promise<EventoConvite | null> {
    return this.prisma.evento.findUnique({ where: { conviteCodigo: codigo }, select: SELECT_EVENTO_CONVITE });
  }

  /** Grava o código só se o evento ainda não tiver um (corrida entre duas abas não sobrescreve). */
  definirCodigo(eventoId: string, codigo: string): Promise<Prisma.BatchPayload> {
    return this.prisma.evento.updateMany({ where: { id: eventoId, conviteCodigo: null }, data: { conviteCodigo: codigo } });
  }

  definirMensagem(eventoId: string, mensagem: string | null) {
    return this.prisma.evento.update({ where: { id: eventoId }, data: { conviteMensagem: mensagem }, select: { id: true } });
  }

  listar(eventoId: string): Promise<ConvidadoLista[]> {
    return this.prisma.convidado.findMany({
      where: { eventoId },
      select: SELECT_CONVIDADO,
      orderBy: [{ nome: 'asc' }, { criadoEm: 'asc' }],
    });
  }

  contar(eventoId: string): Promise<number> {
    return this.prisma.convidado.count({ where: { eventoId } });
  }

  /** Total de pessoas confirmadas (convidado + acompanhantes) — usado no orçamento. */
  async pessoasConfirmadas(eventoId: string): Promise<{ confirmados: number; pessoas: number }> {
    const r = await this.prisma.convidado.aggregate({
      where: { eventoId, resposta: RespostaConvidado.CONFIRMADO },
      _count: { _all: true },
      _sum: { acompanhantes: true },
    });
    return { confirmados: r._count._all, pessoas: r._count._all + (r._sum.acompanhantes ?? 0) };
  }

  buscar(eventoId: string, convidadoId: string) {
    return this.prisma.convidado.findFirst({ where: { id: convidadoId, eventoId }, select: SELECT_CONVIDADO });
  }

  criar(eventoId: string, dados: LinhaConvidado): Promise<ConvidadoLista> {
    return this.prisma.convidado.create({ data: { eventoId, ...dados }, select: SELECT_CONVIDADO });
  }

  criarVarios(eventoId: string, linhas: LinhaConvidado[]): Promise<Prisma.BatchPayload> {
    return this.prisma.convidado.createMany({ data: linhas.map((l) => ({ eventoId, ...l })) });
  }

  /** Atualiza só se o convidado for do evento (IDOR); devolve null se não existir. */
  async atualizar(eventoId: string, convidadoId: string, dados: Prisma.ConvidadoUpdateManyMutationInput) {
    const r = await this.prisma.convidado.updateMany({ where: { id: convidadoId, eventoId }, data: dados });
    return r.count === 1 ? this.buscar(eventoId, convidadoId) : null;
  }

  remover(eventoId: string, convidadoId: string): Promise<Prisma.BatchPayload> {
    return this.prisma.convidado.deleteMany({ where: { id: convidadoId, eventoId } });
  }

  /** Novo link do convidado; mantém só os últimos links ativos. */
  async criarToken(convidadoId: string, tokenHash: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.tokenConvidado.create({ data: { convidadoId, tokenHash } });
      const antigos = await tx.tokenConvidado.findMany({
        where: { convidadoId },
        orderBy: { criadoEm: 'desc' },
        skip: MAXIMO_TOKENS_POR_CONVIDADO,
        select: { id: true },
      });
      if (antigos.length > 0) await tx.tokenConvidado.deleteMany({ where: { id: { in: antigos.map((a) => a.id) } } });
    });
  }

  /** Convidado dono do token, só dentro do evento informado. */
  async buscarPorToken(eventoId: string, tokenHash: string) {
    const registro = await this.prisma.tokenConvidado.findUnique({
      where: { tokenHash },
      select: { convidado: { select: { ...SELECT_CONVIDADO, eventoId: true } } },
    });
    if (!registro || registro.convidado.eventoId !== eventoId) return null;
    return registro.convidado;
  }

  responder(
    eventoId: string,
    convidadoId: string,
    dados: { resposta: RespostaConvidado; acompanhantes: number; restricaoAlimentar?: string | null },
    agora: Date,
  ): Promise<Prisma.BatchPayload> {
    return this.prisma.convidado.updateMany({
      where: { id: convidadoId, eventoId },
      data: { ...dados, respondidoEm: agora },
    });
  }

  /** Só registra a primeira chegada; a segunda leitura do mesmo QR não muda o horário. */
  registrarCheckin(eventoId: string, convidadoId: string, porId: string, agora: Date): Promise<Prisma.BatchPayload> {
    return this.prisma.convidado.updateMany({
      where: { id: convidadoId, eventoId, checkinEm: null },
      data: { checkinEm: agora, checkinPorId: porId },
    });
  }

  desfazerCheckin(eventoId: string, convidadoId: string): Promise<Prisma.BatchPayload> {
    return this.prisma.convidado.updateMany({
      where: { id: convidadoId, eventoId },
      data: { checkinEm: null, checkinPorId: null },
    });
  }

  /** Quem tem e-mail, não recusou e não recebeu lembrete desde `desde`. */
  listarParaLembrete(eventoId: string, desde: Date) {
    return this.prisma.convidado.findMany({
      where: {
        eventoId,
        resposta: { not: RespostaConvidado.RECUSADO },
        contato: { contains: '@' },
        OR: [{ lembreteEnviadoEm: null }, { lembreteEnviadoEm: { lt: desde } }],
      },
      select: { id: true, nome: true, contato: true, resposta: true },
      take: 1000,
    });
  }

  marcarLembrete(convidadoId: string, agora: Date) {
    return this.prisma.convidado.update({ where: { id: convidadoId }, data: { lembreteEnviadoEm: agora }, select: { id: true } });
  }

  listarRestricoes(eventoId: string) {
    return this.prisma.convidado.findMany({
      where: { eventoId, resposta: { not: RespostaConvidado.RECUSADO }, restricaoAlimentar: { not: null } },
      select: { nome: true, resposta: true, restricaoAlimentar: true, acompanhantes: true },
      orderBy: { nome: 'asc' },
    });
  }

  /** Buffets com contratação ativa no evento: a conversa (solicitação) e o nome da loja. */
  listarBuffetsContratados(eventoId: string) {
    return this.prisma.contratacao.findMany({
      where: {
        eventoId,
        status: StatusContratacao.ATIVA,
        proposta: { solicitacao: { servico: { categoria: CategoriaServico.BUFFET } } },
      },
      select: { proposta: { select: { solicitacaoId: true } }, perfilFornecedor: { select: { nomeComercial: true } } },
    });
  }
}
