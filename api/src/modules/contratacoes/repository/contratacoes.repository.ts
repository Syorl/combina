import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { SELECT_CONTRATACAO, type ContratacaoProjetada } from './contratacao.select';

export type ContratacaoComRelacoes = ContratacaoProjetada;

/** Usada só para checar o dono; os ids de dono não saem na resposta. */
const SELECT_COM_DONOS = {
  ...SELECT_CONTRATACAO,
  evento: { select: { ...SELECT_CONTRATACAO.evento.select, organizadorId: true } },
  perfilFornecedor: { select: { ...SELECT_CONTRATACAO.perfilFornecedor.select, usuarioId: true } },
} as const satisfies Prisma.ContratacaoSelect;

export type ContratacaoComDonos = Prisma.ContratacaoGetPayload<{ select: typeof SELECT_COM_DONOS }>;

@Injectable()
export class ContratacoesRepository {
  constructor(private readonly prisma: PrismaService) {}

  buscarPorIdComDonos(id: string): Promise<ContratacaoComDonos | null> {
    return this.prisma.contratacao.findUnique({
      where: { id },
      select: SELECT_COM_DONOS,
    });
  }

  listarPorOrganizador(organizadorId: string, skip: number, take: number): Promise<ContratacaoComRelacoes[]> {
    return this.prisma.contratacao.findMany({
      where: {
        evento: { organizadorId },
      },
      select: SELECT_CONTRATACAO,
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
      select: SELECT_CONTRATACAO,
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
