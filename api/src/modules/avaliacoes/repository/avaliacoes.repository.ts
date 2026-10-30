import { Injectable } from '@nestjs/common';
import {
  PapelAvaliacao,
  Prisma,
  type Avaliacao,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export interface AvaliacaoDoFornecedor {
  id: string;
  nota: number;
  comentario: string | null;
  criadoEm: Date;
  organizador: {
    primeiroNome: string;
  };
}

@Injectable()
export class AvaliacoesRepository {
  constructor(private readonly prisma: PrismaService) {}

  criar(dados: Prisma.AvaliacaoUncheckedCreateInput, tx?: Prisma.TransactionClient): Promise<Avaliacao> {
    const client = tx ?? this.prisma;
    return client.avaliacao.create({ data: dados });
  }

  buscarPorContratacaoEAutor(contratacaoId: string, autor: PapelAvaliacao): Promise<Avaliacao | null> {
    return this.prisma.avaliacao.findUnique({
      where: {
        contratacaoId_autor: {
          contratacaoId,
          autor,
        },
      },
    });
  }

  async listarPorFornecedor(
    perfilFornecedorId: string,
    skip: number,
    take: number,
  ): Promise<AvaliacaoDoFornecedor[]> {
    const registros = await this.prisma.avaliacao.findMany({
      where: {
        contratacao: { perfilFornecedorId },
        autor: PapelAvaliacao.ORGANIZADOR,
        ocultadaEm: null,
      },
      select: {
        id: true,
        nota: true,
        comentario: true,
        criadoEm: true,
        contratacao: {
          select: {
            evento: {
              select: {
                organizador: {
                  select: {
                    nome: true,
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { criadoEm: 'desc' },
      skip,
      take,
    });

    return registros.map((r) => ({
      id: r.id,
      nota: r.nota,
      comentario: r.comentario,
      criadoEm: r.criadoEm,
      organizador: {
        primeiroNome: r.contratacao.evento.organizador.nome.trim().split(/\s+/)[0],
      },
    }));
  }

  contarPorFornecedor(perfilFornecedorId: string): Promise<number> {
    return this.prisma.avaliacao.count({
      where: {
        contratacao: { perfilFornecedorId },
        autor: PapelAvaliacao.ORGANIZADOR,
        ocultadaEm: null,
      },
    });
  }

  async obterStatsOrganizador(
    organizadorId: string,
  ): Promise<{ notaMedia: number | null; totalAvaliacoes: number }> {
    const agg = await this.prisma.avaliacao.aggregate({
      where: {
        contratacao: {
          evento: { organizadorId },
        },
        autor: PapelAvaliacao.FORNECEDOR,
        ocultadaEm: null,
      },
      _avg: { nota: true },
      _count: { nota: true },
    });

    const totalAvaliacoes = agg._count.nota;
    const notaMedia =
      agg._avg.nota !== null ? Number(agg._avg.nota.toFixed(1)) : null;

    return { notaMedia, totalAvaliacoes };
  }
}
