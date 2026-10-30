import { Injectable } from '@nestjs/common';
import { Prisma, StatusContratacao } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export const SELECAO_ITEM_CRONOGRAMA = {
  id: true,
  eventoId: true,
  inicio: true,
  fim: true,
  atividade: true,
  local: true,
  observacao: true,
  criadoEm: true,
  atualizadoEm: true,
} as const satisfies Prisma.ItemCronogramaSelect;

export type ItemCronogramaProjetado = Prisma.ItemCronogramaGetPayload<{
  select: typeof SELECAO_ITEM_CRONOGRAMA;
}>;

@Injectable()
export class AgendaRepository {
  constructor(private readonly prisma: PrismaService) {}

  criar(dados: {
    eventoId: string;
    inicio: Date;
    fim?: Date | null;
    atividade: string;
    local?: string;
    observacao?: string;
  }): Promise<ItemCronogramaProjetado> {
    return this.prisma.itemCronograma.create({
      data: dados,
      select: SELECAO_ITEM_CRONOGRAMA,
    });
  }

  buscarPorId(id: string): Promise<ItemCronogramaProjetado | null> {
    return this.prisma.itemCronograma.findUnique({
      where: { id },
      select: SELECAO_ITEM_CRONOGRAMA,
    });
  }

  listarPorEvento(eventoId: string): Promise<ItemCronogramaProjetado[]> {
    return this.prisma.itemCronograma.findMany({
      where: { eventoId },
      select: SELECAO_ITEM_CRONOGRAMA,
      orderBy: { inicio: 'asc' },
    });
  }

  listarContratacoesAtivasPorEvento(eventoId: string) {
    return this.prisma.contratacao.findMany({
      where: {
        eventoId,
        status: StatusContratacao.ATIVA,
      },
      select: {
        id: true,
        eventoId: true,
        criadoEm: true,
        atualizadoEm: true,
        perfilFornecedor: {
          select: {
            nomeComercial: true,
          },
        },
        proposta: {
          select: {
            descricao: true,
            solicitacao: {
              select: {
                servico: {
                  select: {
                    titulo: true,
                  },
                },
              },
            },
          },
        },
      },
    });
  }

  atualizar(
    id: string,
    dados: Prisma.ItemCronogramaUpdateInput,
  ): Promise<ItemCronogramaProjetado> {
    return this.prisma.itemCronograma.update({
      where: { id },
      data: dados,
      select: SELECAO_ITEM_CRONOGRAMA,
    });
  }

  async excluir(id: string): Promise<{ id: string }> {
    await this.prisma.itemCronograma.delete({
      where: { id },
    });
    return { id };
  }
}
