import { Injectable } from '@nestjs/common';
import { Prisma, type Favorito } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export interface FavoritoComDetalhes extends Favorito {
  perfilFornecedor: {
    id: string;
    usuarioId: string;
    nomeComercial: string;
    logoUrl: string | null;
    descricao: string;
    cidade: string;
    uf: string;
    bairro: { nome: string } | null;
    disponivelHoje: boolean;
    statusAprovacao: string;
    usuario: {
      id: string;
      nome: string;
    };
    servicos: Array<{
      id: string;
      categoria: string;
      precoBase: Prisma.Decimal | null;
    }>;
  };
  evento?: {
    id: string;
    nome: string;
  } | null;
}

@Injectable()
export class FavoritosRepository {
  constructor(private readonly prisma: PrismaService) {}

  async buscarExistente(
    organizadorId: string,
    perfilFornecedorId: string,
    eventoId?: string | null,
  ): Promise<Favorito | null> {
    return this.prisma.favorito.findFirst({
      where: {
        organizadorId,
        perfilFornecedorId,
        eventoId: eventoId ?? null,
      },
    });
  }

  async criar(dados: {
    organizadorId: string;
    perfilFornecedorId: string;
    eventoId?: string | null;
  }): Promise<Favorito> {
    return this.prisma.favorito.create({
      data: {
        organizadorId: dados.organizadorId,
        perfilFornecedorId: dados.perfilFornecedorId,
        eventoId: dados.eventoId ?? null,
      },
    });
  }

  async remover(
    organizadorId: string,
    perfilFornecedorId: string,
    eventoId?: string,
  ): Promise<number> {
    const where: Prisma.FavoritoWhereInput = {
      organizadorId,
      perfilFornecedorId,
    };
    if (eventoId) {
      where.eventoId = eventoId;
    }
    const res = await this.prisma.favorito.deleteMany({ where });
    return res.count;
  }

  async listar(
    organizadorId: string,
    eventoId?: string,
    skip = 0,
    take = 10,
  ): Promise<FavoritoComDetalhes[]> {
    const where: Prisma.FavoritoWhereInput = {
      organizadorId,
    };
    if (eventoId) {
      where.eventoId = eventoId;
    }

    return (await this.prisma.favorito.findMany({
      where,
      skip,
      take,
      orderBy: { criadoEm: 'desc' },
      include: {
        perfilFornecedor: {
          select: {
            id: true,
            usuarioId: true,
            nomeComercial: true,
            logoUrl: true,
            descricao: true,
            cidade: true,
            uf: true,
            bairro: { select: { nome: true } },
            disponivelHoje: true,
            statusAprovacao: true,
            usuario: {
              select: {
                id: true,
                nome: true,
              },
            },
            servicos: {
              select: {
                id: true,
                categoria: true,
                precoBase: true,
              },
            },
          },
        },
        evento: {
          select: {
            id: true,
            nome: true,
          },
        },
      },
    })) as unknown as FavoritoComDetalhes[];
  }

  async contar(organizadorId: string, eventoId?: string): Promise<number> {
    const where: Prisma.FavoritoWhereInput = {
      organizadorId,
    };
    if (eventoId) {
      where.eventoId = eventoId;
    }
    return this.prisma.favorito.count({ where });
  }
}
