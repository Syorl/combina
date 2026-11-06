import { Injectable } from '@nestjs/common';
import { Prisma, StatusSolicitacao, type Solicitacao } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

const INCLUSAO_COMPLETA = {
  evento: {
    include: {
      organizador: {
        select: {
          id: true,
          nome: true,
          email: true,
        },
      },
    },
  },
  perfilFornecedor: {
    select: {
      id: true,
      nomeComercial: true,
      logoUrl: true,
      cidade: true,
      uf: true,
    },
  },
  servico: true,
  combo: { select: { id: true, nome: true, descontoPercentual: true } },
  propostas: {
    orderBy: { criadoEm: 'desc' },
  },
} as const;

export type SolicitacaoComRelacoes = Prisma.SolicitacaoGetPayload<{
  include: typeof INCLUSAO_COMPLETA;
}>;

@Injectable()
export class SolicitacoesRepository {
  constructor(private readonly prisma: PrismaService) {}

  criar(dados: Prisma.SolicitacaoUncheckedCreateInput, tx?: Prisma.TransactionClient): Promise<Solicitacao> {
    const client = tx ?? this.prisma;
    return client.solicitacao.create({ data: dados });
  }

  buscarPorId(id: string): Promise<Solicitacao | null> {
    return this.prisma.solicitacao.findUnique({ where: { id } });
  }

  buscarPorIdCompleta(id: string): Promise<SolicitacaoComRelacoes | null> {
    return this.prisma.solicitacao.findUnique({
      where: { id },
      include: INCLUSAO_COMPLETA,
    });
  }

  buscarAtiva(eventoId: string, perfilFornecedorId: string): Promise<Solicitacao | null> {
    return this.prisma.solicitacao.findFirst({
      where: {
        eventoId,
        perfilFornecedorId,
        status: { in: [StatusSolicitacao.PENDENTE, StatusSolicitacao.RESPONDIDA] },
      },
    });
  }

  listarEnviadas(
    organizadorId: string,
    eventoId: string | undefined,
    skip: number,
    take: number,
  ): Promise<SolicitacaoComRelacoes[]> {
    return this.prisma.solicitacao.findMany({
      where: {
        evento: { organizadorId },
        ...(eventoId && { eventoId }),
      },
      include: INCLUSAO_COMPLETA,
      orderBy: { criadoEm: 'desc' },
      skip,
      take,
    });
  }

  contarEnviadas(organizadorId: string, eventoId?: string): Promise<number> {
    return this.prisma.solicitacao.count({
      where: {
        evento: { organizadorId },
        ...(eventoId && { eventoId }),
      },
    });
  }

  listarRecebidas(perfilFornecedorId: string, skip: number, take: number): Promise<SolicitacaoComRelacoes[]> {
    return this.prisma.solicitacao.findMany({
      where: { perfilFornecedorId },
      include: INCLUSAO_COMPLETA,
      orderBy: { criadoEm: 'desc' },
      skip,
      take,
    });
  }

  contarRecebidas(perfilFornecedorId: string): Promise<number> {
    return this.prisma.solicitacao.count({
      where: { perfilFornecedorId },
    });
  }

  atualizar(id: string, dados: Prisma.SolicitacaoUpdateInput, tx?: Prisma.TransactionClient): Promise<Solicitacao> {
    const client = tx ?? this.prisma;
    return client.solicitacao.update({
      where: { id },
      data: dados,
    });
  }

  executarTransacao<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(fn);
  }
}
