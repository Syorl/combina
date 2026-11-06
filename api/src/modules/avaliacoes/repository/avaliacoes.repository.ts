import { Injectable } from '@nestjs/common';
import {
  PapelAvaliacao,
  PapelCancelamento,
  PapelCancelamentoAgora,
  PerfilUsuario,
  Prisma,
  StatusContratacao,
  type Avaliacao,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export interface AvaliacaoDoFornecedor {
  id: string;
  nota: number;
  qualidade: number | null;
  pontualidade: number | null;
  comunicacao: number | null;
  cumpriuProposta: number | null;
  custoBeneficio: number | null;
  comentario: string | null;
  resposta: string | null;
  respondidaEm: Date | null;
  criadoEm: Date;
  organizador: {
    primeiroNome: string;
    fotoUrl: string | null;
  };
}

export interface IndicadoresAvaliacoes {
  notaMedia: number | null;
  totalAvaliacoes: number;
  percentualRecomendacao: number | null;
  mediasPorCriterio: {
    qualidade: number | null;
    pontualidade: number | null;
    comunicacao: number | null;
    cumpriuProposta: number | null;
    custoBeneficio: number | null;
  };
  distribuicaoNotas: {
    estrela5: number;
    estrela4: number;
    estrela3: number;
    estrela2: number;
    estrela1: number;
  };
  seloExcelencia: boolean;
}

@Injectable()
export class AvaliacoesRepository {
  constructor(private readonly prisma: PrismaService) {}

  criar(dados: Prisma.AvaliacaoUncheckedCreateInput, tx?: Prisma.TransactionClient): Promise<Avaliacao> {
    const client = tx ?? this.prisma;
    return client.avaliacao.create({ data: dados });
  }

  atualizar(
    id: string,
    dados: Prisma.AvaliacaoUncheckedUpdateInput,
    tx?: Prisma.TransactionClient,
  ): Promise<Avaliacao> {
    const client = tx ?? this.prisma;
    return client.avaliacao.update({
      where: { id },
      data: dados,
    });
  }

  buscarPorId(id: string) {
    return this.prisma.avaliacao.findUnique({
      where: { id },
      include: {
        contratacao: {
          include: {
            perfilFornecedor: {
              select: {
                id: true,
                usuarioId: true,
              },
            },
            evento: {
              select: {
                id: true,
                organizadorId: true,
                nome: true,
              },
            },
          },
        },
      },
    });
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

  buscarPorContratacao(contratacaoId: string): Promise<Avaliacao[]> {
    return this.prisma.avaliacao.findMany({
      where: { contratacaoId },
    });
  }

  async buscarExpiradasParaRevelar(agora: Date) {
    return this.prisma.avaliacao.findMany({
      where: {
        revelada: false,
        ocultaAte: { lte: agora },
      },
      include: {
        contratacao: {
          select: {
            id: true,
            perfilFornecedor: {
              select: { usuarioId: true },
            },
            evento: {
              select: { organizadorId: true, nome: true },
            },
          },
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
        revelada: true,
        ocultadaEm: null,
      },
      select: {
        id: true,
        nota: true,
        qualidade: true,
        pontualidade: true,
        comunicacao: true,
        cumpriuProposta: true,
        custoBeneficio: true,
        comentario: true,
        resposta: true,
        respondidaEm: true,
        criadoEm: true,
        contratacao: {
          select: {
            evento: {
              select: {
                organizador: {
                  select: {
                    nome: true,
                    fotoUrl: true,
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
      nota: Number(r.nota),
      qualidade: r.qualidade,
      pontualidade: r.pontualidade,
      comunicacao: r.comunicacao,
      cumpriuProposta: r.cumpriuProposta,
      custoBeneficio: r.custoBeneficio,
      comentario: r.comentario,
      resposta: r.resposta,
      respondidaEm: r.respondidaEm,
      criadoEm: r.criadoEm,
      organizador: {
        primeiroNome: r.contratacao.evento.organizador.nome.trim().split(/\s+/)[0],
        fotoUrl: r.contratacao.evento.organizador.fotoUrl,
      },
    }));
  }

  contarPorFornecedor(perfilFornecedorId: string): Promise<number> {
    return this.prisma.avaliacao.count({
      where: {
        contratacao: { perfilFornecedorId },
        autor: PapelAvaliacao.ORGANIZADOR,
        revelada: true,
        ocultadaEm: null,
      },
    });
  }

  async obterIndicadoresFornecedor(perfilFornecedorId: string): Promise<IndicadoresAvaliacoes> {
    const todas = await this.prisma.avaliacao.findMany({
      where: {
        contratacao: { perfilFornecedorId },
        autor: PapelAvaliacao.ORGANIZADOR,
        revelada: true,
        ocultadaEm: null,
      },
      select: {
        nota: true,
        qualidade: true,
        pontualidade: true,
        comunicacao: true,
        cumpriuProposta: true,
        custoBeneficio: true,
        criadoEm: true,
      },
    });

    const totalAvaliacoes = todas.length;
    if (totalAvaliacoes === 0) {
      return {
        notaMedia: null,
        totalAvaliacoes: 0,
        percentualRecomendacao: null,
        mediasPorCriterio: {
          qualidade: null,
          pontualidade: null,
          comunicacao: null,
          cumpriuProposta: null,
          custoBeneficio: null,
        },
        distribuicaoNotas: {
          estrela5: 0,
          estrela4: 0,
          estrela3: 0,
          estrela2: 0,
          estrela1: 0,
        },
        seloExcelencia: false,
      };
    }

    const notas = todas.map((a) => Number(a.nota));
    const somaNotas = notas.reduce((acc, curr) => acc + curr, 0);
    const notaMedia = Number((somaNotas / totalAvaliacoes).toFixed(1));

    // % recomendação: organizadores com nota >= 4.0
    const recomendadas = todas.filter((a) => Number(a.nota) >= 4.0).length;
    const percentualRecomendacao = Math.round((recomendadas / totalAvaliacoes) * 100);

    const calcularMediaCriterio = (valores: Array<number | null>): number | null => {
      const validos = valores.filter((v): v is number => v !== null && v !== undefined);
      if (validos.length === 0) return null;
      const soma = validos.reduce((a, b) => a + b, 0);
      return Number((soma / validos.length).toFixed(1));
    };

    const mediasPorCriterio = {
      qualidade: calcularMediaCriterio(todas.map((a) => a.qualidade)),
      pontualidade: calcularMediaCriterio(todas.map((a) => a.pontualidade)),
      comunicacao: calcularMediaCriterio(todas.map((a) => a.comunicacao)),
      cumpriuProposta: calcularMediaCriterio(todas.map((a) => a.cumpriuProposta)),
      custoBeneficio: calcularMediaCriterio(todas.map((a) => a.custoBeneficio)),
    };

    const distribuicaoNotas = {
      estrela5: todas.filter((a) => Math.round(Number(a.nota)) === 5).length,
      estrela4: todas.filter((a) => Math.round(Number(a.nota)) === 4).length,
      estrela3: todas.filter((a) => Math.round(Number(a.nota)) === 3).length,
      estrela2: todas.filter((a) => Math.round(Number(a.nota)) === 2).length,
      estrela1: todas.filter((a) => Math.round(Number(a.nota)) <= 1).length,
    };

    // Selo de excelência: últimos 90 dias
    const limite90Dias = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    const ultimos90 = todas.filter((a) => a.criadoEm >= limite90Dias);
    const notas90 = ultimos90.map((a) => Number(a.nota));
    const media90 =
      notas90.length > 0 ? notas90.reduce((a, b) => a + b, 0) / notas90.length : null;

    const cancelamentos90 = await this.prisma.contratacao.count({
      where: {
        perfilFornecedorId,
        status: StatusContratacao.CANCELADA,
        canceladoPor: PapelCancelamento.FORNECEDOR,
        atualizadoEm: { gte: limite90Dias },
      },
    });

    const seloExcelencia =
      ultimos90.length >= 1 &&
      media90 !== null &&
      media90 >= 4.8 &&
      cancelamentos90 === 0;

    return {
      notaMedia,
      totalAvaliacoes,
      percentualRecomendacao,
      mediasPorCriterio,
      distribuicaoNotas,
      seloExcelencia,
    };
  }

  async obterStatsOrganizador(
    organizadorId: string,
  ): Promise<{
    notaMedia: number | null;
    totalAvaliacoes: number;
    selos?: string[];
    organizadorConfiavel?: boolean;
    cancelamentosEmCimaDaHora?: number;
  }> {
    const agora = new Date();
    const data90dAtras = new Date(agora.getTime() - 90 * 24 * 60 * 60 * 1000);

    const [aggContratacao, avaliacoesAgora, cancelamentosAgora] = await Promise.all([
      this.prisma.avaliacao.findMany({
        where: {
          contratacao: {
            evento: { organizadorId },
          },
          autor: PapelAvaliacao.FORNECEDOR,
          revelada: true,
          ocultadaEm: null,
        },
        select: { nota: true },
      }),
      this.prisma.avaliacaoAgora?.findMany
        ? this.prisma.avaliacaoAgora.findMany({
            where: {
              pedido: { clienteId: organizadorId },
              autorPapel: PerfilUsuario.FORNECEDOR,
              revelada: true,
            },
            select: { nota: true },
          })
        : Promise.resolve([]),
      this.prisma.pedidoAgora?.count
        ? this.prisma.pedidoAgora.count({
            where: {
              clienteId: organizadorId,
              canceladoPor: PapelCancelamentoAgora.CLIENTE,
              cancelamentoEmCimaDaHora: true,
              atualizadoEm: { gte: data90dAtras },
            },
          })
        : Promise.resolve(0),
    ]);

    const todasNotas = [
      ...aggContratacao.map((a) => Number(a.nota)),
      ...avaliacoesAgora.map((a) => a.nota),
    ];

    const totalAvaliacoes = todasNotas.length;
    const notaMedia =
      totalAvaliacoes > 0
        ? Number((todasNotas.reduce((acc, curr) => acc + curr, 0) / totalAvaliacoes).toFixed(1))
        : null;

    const organizadorConfiavel =
      notaMedia !== null &&
      notaMedia >= 4.7 &&
      totalAvaliacoes >= 5 &&
      cancelamentosAgora === 0;

    const selos: string[] = [];
    if (organizadorConfiavel) {
      selos.push('ORGANIZADOR_CONFIAVEL');
    }

    return {
      notaMedia,
      totalAvaliacoes,
      selos,
      organizadorConfiavel,
      cancelamentosEmCimaDaHora: cancelamentosAgora,
    };
  }
}
