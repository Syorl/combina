import { Injectable } from '@nestjs/common';
import {
  CategoriaServico,
  PapelAvaliacao,
  PapelCancelamento,
  Prisma,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  type PerfilFornecedor,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export interface FornecedorPublico {
  id: string;
  nomeComercial: string;
  descricao: string;
  cidade: string;
  uf: string;
  cancelamentosPeloFornecedor: number;
  notaMedia: number | null;
  totalAvaliacoes: number;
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
      usuario: { bloqueadoEm: null },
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

  async listarMarketplace(filtros: FiltrosMarketplace, skip: number, take: number): Promise<FornecedorPublico[]> {
    const fornecedores = await this.prisma.perfilFornecedor.findMany({
      where: this.montarWhereMarketplace(filtros),
      select: SELECAO_PUBLICA,
      orderBy: { nomeComercial: 'asc' },
      skip,
      take,
    });

    if (fornecedores.length === 0) {
      return [];
    }

    const fornecedorIds = fornecedores.map((f) => f.id);

    const [cancelamentos, avaliacoes] = await Promise.all([
      this.prisma.contratacao.groupBy({
        by: ['perfilFornecedorId'],
        where: {
          perfilFornecedorId: { in: fornecedorIds },
          status: StatusContratacao.CANCELADA,
          canceladoPor: PapelCancelamento.FORNECEDOR,
        },
        _count: { _all: true },
      }),
      this.prisma.avaliacao.findMany({
        where: {
          contratacao: { perfilFornecedorId: { in: fornecedorIds } },
          autor: PapelAvaliacao.ORGANIZADOR,
          ocultadaEm: null,
        },
        select: {
          nota: true,
          contratacao: {
            select: { perfilFornecedorId: true },
          },
        },
      }),
    ]);

    const cancelamentosMap = new Map<string, number>(
      cancelamentos.map((c) => [c.perfilFornecedorId, c._count._all]),
    );

    const notasMap = new Map<string, number[]>();
    for (const a of avaliacoes) {
      const fid = a.contratacao.perfilFornecedorId;
      const notas = notasMap.get(fid) ?? [];
      notas.push(a.nota);
      notasMap.set(fid, notas);
    }

    return fornecedores.map((f) => {
      const notas = notasMap.get(f.id) ?? [];
      const totalAvaliacoes = notas.length;
      const notaMedia =
        totalAvaliacoes > 0
          ? Number((notas.reduce((acc, curr) => acc + curr, 0) / totalAvaliacoes).toFixed(1))
          : null;
      const cancelamentosPeloFornecedor = cancelamentosMap.get(f.id) ?? 0;

      return {
        ...f,
        cancelamentosPeloFornecedor,
        notaMedia,
        totalAvaliacoes,
      };
    });
  }

  contarMarketplace(filtros: FiltrosMarketplace): Promise<number> {
    return this.prisma.perfilFornecedor.count({
      where: this.montarWhereMarketplace(filtros),
    });
  }

  async buscarPublicoPorId(id: string): Promise<FornecedorPublico | null> {
    const fornecedor = await this.prisma.perfilFornecedor.findFirst({
      where: {
        id,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        usuario: { bloqueadoEm: null },
      },
      select: SELECAO_PUBLICA,
    });

    if (!fornecedor) {
      return null;
    }

    const [cancelamentosCount, avaliacoesAgg] = await Promise.all([
      this.prisma.contratacao.count({
        where: {
          perfilFornecedorId: id,
          status: StatusContratacao.CANCELADA,
          canceladoPor: PapelCancelamento.FORNECEDOR,
        },
      }),
      this.prisma.avaliacao.aggregate({
        where: {
          contratacao: { perfilFornecedorId: id },
          autor: PapelAvaliacao.ORGANIZADOR,
          ocultadaEm: null,
        },
        _avg: { nota: true },
        _count: { nota: true },
      }),
    ]);

    const totalAvaliacoes = avaliacoesAgg._count.nota;
    const notaMedia =
      avaliacoesAgg._avg.nota !== null
        ? Number(avaliacoesAgg._avg.nota.toFixed(1))
        : null;

    return {
      ...fornecedor,
      cancelamentosPeloFornecedor: cancelamentosCount,
      notaMedia,
      totalAvaliacoes,
    };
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
