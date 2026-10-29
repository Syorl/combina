import { Injectable } from '@nestjs/common';
import { Prisma, StatusProposta, type Proposta } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

const INCLUSAO_PROPOSTA_COMPLETA = {
  solicitacao: {
    include: {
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
      perfilFornecedor: true,
    },
  },
} as const;

export type PropostaComRelacoes = Prisma.PropostaGetPayload<{
  include: typeof INCLUSAO_PROPOSTA_COMPLETA;
}>;

@Injectable()
export class PropostasRepository {
  constructor(private readonly prisma: PrismaService) {}

  criar(dados: Prisma.PropostaUncheckedCreateInput, tx?: Prisma.TransactionClient): Promise<Proposta> {
    const client = tx ?? this.prisma;
    return client.proposta.create({ data: dados });
  }

  buscarPorId(id: string): Promise<Proposta | null> {
    return this.prisma.proposta.findUnique({ where: { id } });
  }

  buscarPorIdCompleta(id: string): Promise<PropostaComRelacoes | null> {
    return this.prisma.proposta.findUnique({
      where: { id },
      include: INCLUSAO_PROPOSTA_COMPLETA,
    });
  }

  listarPorSolicitacao(solicitacaoId: string): Promise<Proposta[]> {
    return this.prisma.proposta.findMany({
      where: { solicitacaoId },
      orderBy: { criadoEm: 'desc' },
    });
  }

  substituirEnviadas(solicitacaoId: string, tx: Prisma.TransactionClient): Promise<Prisma.BatchPayload> {
    return tx.proposta.updateMany({
      where: {
        solicitacaoId,
        status: StatusProposta.ENVIADA,
      },
      data: {
        status: StatusProposta.SUBSTITUIDA,
      },
    });
  }

  executarTransacao<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(fn);
  }
}
