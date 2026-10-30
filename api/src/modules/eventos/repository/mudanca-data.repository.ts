import { Injectable } from '@nestjs/common';
import {
  Prisma,
  SituacaoRespostaMudancaData,
  StatusMudancaData,
  type RespostaMudancaDataFornecedor,
  type SolicitacaoMudancaData,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

@Injectable()
export class MudancaDataRepository {
  constructor(private readonly prisma: PrismaService) {}

  async buscarSolicitacaoPendentePorEvento(eventoId: string) {
    return this.prisma.solicitacaoMudancaData.findFirst({
      where: {
        eventoId,
        status: StatusMudancaData.PENDENTE,
      },
      orderBy: { criadoEm: 'desc' },
      include: {
        respostas: {
          include: {
            perfilFornecedor: {
              select: {
                id: true,
                nomeComercial: true,
                usuarioId: true,
              },
            },
            contratacao: true,
          },
        },
      },
    });
  }

  async buscarSolicitacaoPorId(id: string) {
    return this.prisma.solicitacaoMudancaData.findUnique({
      where: { id },
      include: {
        evento: true,
        respostas: {
          include: {
            perfilFornecedor: true,
            contratacao: true,
          },
        },
      },
    });
  }

  async buscarRespostaPorId(respostaId: string) {
    return this.prisma.respostaMudancaDataFornecedor.findUnique({
      where: { id: respostaId },
      include: {
        solicitacaoMudanca: {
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
          },
        },
        perfilFornecedor: true,
        contratacao: true,
      },
    });
  }

  async listarPedidosPorFornecedor(perfilFornecedorId: string, situacao?: SituacaoRespostaMudancaData) {
    return this.prisma.respostaMudancaDataFornecedor.findMany({
      where: {
        perfilFornecedorId,
        ...(situacao ? { situacao } : {}),
      },
      orderBy: { criadoEm: 'desc' },
      include: {
        solicitacaoMudanca: {
          include: {
            evento: {
              select: {
                id: true,
                nome: true,
                data: true,
                organizador: { select: { id: true, nome: true, email: true } },
              },
            },
          },
        },
        contratacao: {
          select: {
            id: true,
            valor: true,
            status: true,
          },
        },
      },
    });
  }

  async cancelarSolicitacoesPendentes(eventoId: string, tx?: Prisma.TransactionClient): Promise<void> {
    const client = tx ?? this.prisma;
    await client.solicitacaoMudancaData.updateMany({
      where: {
        eventoId,
        status: StatusMudancaData.PENDENTE,
      },
      data: {
        status: StatusMudancaData.CANCELADA,
      },
    });
  }

  async criarSolicitacaoComRespostas(
    dados: {
      eventoId: string;
      dataAtual: Date;
      novaDataProposta: Date;
      prazoRespostaEm: Date;
      contratacoes: Array<{ id: string; perfilFornecedorId: string }>;
    },
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma;

    return client.solicitacaoMudancaData.create({
      data: {
        eventoId: dados.eventoId,
        dataAtual: dados.dataAtual,
        novaDataProposta: dados.novaDataProposta,
        status: StatusMudancaData.PENDENTE,
        prazoRespostaEm: dados.prazoRespostaEm,
        respostas: {
          create: dados.contratacoes.map((c) => ({
            contratacaoId: c.id,
            perfilFornecedorId: c.perfilFornecedorId,
            situacao: SituacaoRespostaMudancaData.PENDENTE,
            custoAdicional: 0,
          })),
        },
      },
      include: {
        respostas: {
          include: {
            perfilFornecedor: {
              select: {
                id: true,
                nomeComercial: true,
                usuarioId: true,
              },
            },
            contratacao: true,
          },
        },
      },
    });
  }

  async atualizarResposta(
    id: string,
    dados: {
      situacao: SituacaoRespostaMudancaData;
      custoAdicional?: number;
      observacao?: string | null;
      respondidoEm: Date;
    },
    tx?: Prisma.TransactionClient,
  ): Promise<RespostaMudancaDataFornecedor> {
    const client = tx ?? this.prisma;
    return client.respostaMudancaDataFornecedor.update({
      where: { id },
      data: {
        situacao: dados.situacao,
        custoAdicional: dados.custoAdicional !== undefined ? new Prisma.Decimal(dados.custoAdicional) : undefined,
        observacao: dados.observacao,
        respondidoEm: dados.respondidoEm,
      },
    });
  }
}
