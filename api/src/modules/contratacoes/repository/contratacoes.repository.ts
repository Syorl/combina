import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

const INCLUSAO_CONTRATACAO = {
  evento: true,
  perfilFornecedor: true,
  proposta: true,
  pagamentos: {
    orderBy: { criadoEm: 'asc' },
  },
} as const;

export type ContratacaoComRelacoes = Prisma.ContratacaoGetPayload<{
  include: typeof INCLUSAO_CONTRATACAO;
}>;

@Injectable()
export class ContratacoesRepository {
  constructor(private readonly prisma: PrismaService) {}

  buscarPorIdCompleta(id: string): Promise<ContratacaoComRelacoes | null> {
    return this.prisma.contratacao.findUnique({
      where: { id },
      include: INCLUSAO_CONTRATACAO,
    });
  }

  listarPorOrganizador(organizadorId: string, skip: number, take: number): Promise<ContratacaoComRelacoes[]> {
    return this.prisma.contratacao.findMany({
      where: {
        evento: { organizadorId },
      },
      include: INCLUSAO_CONTRATACAO,
      orderBy: { criadoEm: 'desc' },
      skip,
      take,
    });
  }

  contarPorOrganizador(organizadorId: string): Promise<number> {
    return this.prisma.contratacao.count({
      where: {
        evento: { organizadorId },
      },
    });
  }

  listarPorFornecedor(perfilFornecedorId: string, skip: number, take: number): Promise<ContratacaoComRelacoes[]> {
    return this.prisma.contratacao.findMany({
      where: { perfilFornecedorId },
      include: INCLUSAO_CONTRATACAO,
      orderBy: { criadoEm: 'desc' },
      skip,
      take,
    });
  }

  contarPorFornecedor(perfilFornecedorId: string): Promise<number> {
    return this.prisma.contratacao.count({
      where: { perfilFornecedorId },
    });
  }
}
