import { Injectable } from '@nestjs/common';
import {
  CategoriaServico,
  Prisma,
  StatusAprovacaoFornecedor,
  type PerfilFornecedor,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export interface FornecedorPublico {
  id: string;
  nomeComercial: string;
  descricao: string;
  cidade: string;
  uf: string;
  servicos: Array<{
    id: string;
    categoria: CategoriaServico;
    titulo: string;
    descricao: string;
    precoBase: Prisma.Decimal | null;
  }>;
}

export interface FiltrosMarketplace {
  categoria?: CategoriaServico;
  uf?: string;
  cidade?: string;
  busca?: string;
}

const SELECAO_PUBLICA = {
  id: true,
  nomeComercial: true,
  descricao: true,
  cidade: true,
  uf: true,
  servicos: {
    where: { ativo: true },
    select: {
      id: true,
      categoria: true,
      titulo: true,
      descricao: true,
      precoBase: true,
    },
  },
} as const;

@Injectable()
export class FornecedoresRepository {
  constructor(private readonly prisma: PrismaService) {}

  buscarPorUsuarioId(usuarioId: string): Promise<PerfilFornecedor | null> {
    return this.prisma.perfilFornecedor.findUnique({
      where: { usuarioId },
      include: { servicos: true },
    });
  }

  buscarPorId(id: string): Promise<PerfilFornecedor | null> {
    return this.prisma.perfilFornecedor.findUnique({
      where: { id },
      include: { servicos: true },
    });
  }

  criar(dados: Prisma.PerfilFornecedorUncheckedCreateInput): Promise<PerfilFornecedor> {
    return this.prisma.perfilFornecedor.create({ data: dados });
  }

  atualizar(id: string, dados: Prisma.PerfilFornecedorUpdateInput): Promise<PerfilFornecedor> {
    return this.prisma.perfilFornecedor.update({
      where: { id },
      data: dados,
    });
  }

  private montarWhereMarketplace(filtros: FiltrosMarketplace): Prisma.PerfilFornecedorWhereInput {
    return {
      statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      ...(filtros.uf && { uf: filtros.uf }),
      ...(filtros.cidade && { cidade: { contains: filtros.cidade, mode: 'insensitive' } }),
      ...(filtros.busca && { nomeComercial: { contains: filtros.busca, mode: 'insensitive' } }),
      ...(filtros.categoria && {
        servicos: {
          some: {
            categoria: filtros.categoria,
            ativo: true,
          },
        },
      }),
    };
  }

  listarMarketplace(filtros: FiltrosMarketplace, skip: number, take: number): Promise<FornecedorPublico[]> {
    return this.prisma.perfilFornecedor.findMany({
      where: this.montarWhereMarketplace(filtros),
      select: SELECAO_PUBLICA,
      orderBy: { nomeComercial: 'asc' },
      skip,
      take,
    });
  }

  contarMarketplace(filtros: FiltrosMarketplace): Promise<number> {
    return this.prisma.perfilFornecedor.count({
      where: this.montarWhereMarketplace(filtros),
    });
  }

  async buscarPublicoPorId(id: string): Promise<FornecedorPublico | null> {
    return this.prisma.perfilFornecedor.findFirst({
      where: {
        id,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      },
      select: SELECAO_PUBLICA,
    });
  }

  listarAdmin(status: StatusAprovacaoFornecedor, skip: number, take: number): Promise<PerfilFornecedor[]> {
    return this.prisma.perfilFornecedor.findMany({
      where: { statusAprovacao: status },
      orderBy: { criadoEm: 'desc' },
      skip,
      take,
    });
  }

  contarAdmin(status: StatusAprovacaoFornecedor): Promise<number> {
    return this.prisma.perfilFornecedor.count({
      where: { statusAprovacao: status },
    });
  }
}
