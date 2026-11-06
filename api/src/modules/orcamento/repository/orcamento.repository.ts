import { Injectable } from '@nestjs/common';
import {
  CategoriaServico,
  Prisma,
  RespostaConvidado,
  StatusContratacao,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export const SELECAO_GASTO_MANUAL = {
  id: true,
  eventoId: true,
  descricao: true,
  categoria: true,
  valor: true,
  data: true,
  criadoEm: true,
  atualizadoEm: true,
} as const satisfies Prisma.GastoManualSelect;

export type GastoManualProjetado = Prisma.GastoManualGetPayload<{
  select: typeof SELECAO_GASTO_MANUAL;
}>;

export const SELECAO_ORCAMENTO = {
  id: true,
  eventoId: true,
  teto: true,
  criadoEm: true,
  atualizadoEm: true,
  categorias: {
    select: {
      id: true,
      categoria: true,
      teto: true,
    },
  },
} as const satisfies Prisma.OrcamentoSelect;

export type OrcamentoProjetado = Prisma.OrcamentoGetPayload<{
  select: typeof SELECAO_ORCAMENTO;
}>;

@Injectable()
export class OrcamentoRepository {
  constructor(private readonly prisma: PrismaService) {}

  buscarOrcamentoPorEventoId(eventoId: string): Promise<OrcamentoProjetado | null> {
    return this.prisma.orcamento.findUnique({
      where: { eventoId },
      select: SELECAO_ORCAMENTO,
    });
  }

  definirOrcamento(
    eventoId: string,
    teto: Prisma.Decimal,
    categorias: { categoria: CategoriaServico; teto: Prisma.Decimal }[],
  ): Promise<OrcamentoProjetado> {
    return this.prisma.$transaction(async (tx) => {
      const orcamento = await tx.orcamento.upsert({
        where: { eventoId },
        create: {
          eventoId,
          teto,
        },
        update: {
          teto,
        },
        select: { id: true },
      });

      await tx.orcamentoCategoria.deleteMany({
        where: { orcamentoId: orcamento.id },
      });

      if (categorias.length > 0) {
        await tx.orcamentoCategoria.createMany({
          data: categorias.map((c) => ({
            orcamentoId: orcamento.id,
            categoria: c.categoria,
            teto: c.teto,
          })),
        });
      }

      return tx.orcamento.findUniqueOrThrow({
        where: { id: orcamento.id },
        select: SELECAO_ORCAMENTO,
      });
    });
  }

  /** Convidados confirmados e pessoas (com acompanhantes) da lista de convidados do evento. */
  async contarConvidadosConfirmados(eventoId: string): Promise<{ confirmados: number; pessoas: number }> {
    const r = await this.prisma.convidado.aggregate({
      where: { eventoId, resposta: RespostaConvidado.CONFIRMADO },
      _count: { _all: true },
      _sum: { acompanhantes: true },
    });
    return { confirmados: r._count._all, pessoas: r._count._all + (r._sum.acompanhantes ?? 0) };
  }

  listarContratacoesAtivasPorEvento(eventoId: string) {
    return this.prisma.contratacao.findMany({
      where: {
        eventoId,
        status: StatusContratacao.ATIVA,
      },
      select: {
        id: true,
        valor: true,
        proposta: {
          select: {
            solicitacao: {
              select: {
                servico: {
                  select: {
                    categoria: true,
                  },
                },
              },
            },
          },
        },
      },
    });
  }

  listarGastosManuaisPorEvento(eventoId: string): Promise<GastoManualProjetado[]> {
    return this.prisma.gastoManual.findMany({
      where: { eventoId },
      select: SELECAO_GASTO_MANUAL,
      orderBy: { data: 'desc' },
    });
  }

  criarGastoManual(
    eventoId: string,
    dados: {
      descricao: string;
      categoria: CategoriaServico;
      valor: Prisma.Decimal;
      data: Date;
    },
  ): Promise<GastoManualProjetado> {
    return this.prisma.gastoManual.create({
      data: {
        eventoId,
        descricao: dados.descricao,
        categoria: dados.categoria,
        valor: dados.valor,
        data: dados.data,
      },
      select: SELECAO_GASTO_MANUAL,
    });
  }

  buscarGastoManualPorId(id: string): Promise<GastoManualProjetado | null> {
    return this.prisma.gastoManual.findUnique({
      where: { id },
      select: SELECAO_GASTO_MANUAL,
    });
  }

  atualizarGastoManual(
    id: string,
    dados: Prisma.GastoManualUpdateInput,
  ): Promise<GastoManualProjetado> {
    return this.prisma.gastoManual.update({
      where: { id },
      data: dados,
      select: SELECAO_GASTO_MANUAL,
    });
  }

  async excluirGastoManual(id: string): Promise<{ id: string }> {
    await this.prisma.gastoManual.delete({
      where: { id },
    });
    return { id };
  }
}
