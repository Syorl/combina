import { Injectable } from '@nestjs/common';
import {
  PapelAvaliacao,
  Prisma,
  StatusOcorrencia,
  TipoOcorrencia,
  type DecisaoOcorrencia,
  type Ocorrencia,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

@Injectable()
export class OcorrenciasRepository {
  constructor(private readonly prisma: PrismaService) {}

  async gerarProximoProtocolo(tx?: Prisma.TransactionClient): Promise<string> {
    const client = tx ?? this.prisma;
    const res = await client.$queryRaw<Array<{ nextval: bigint | number | string }>>`
      SELECT nextval('protocolo_ocorrencia_seq');
    `;
    const seq = Number(res[0]?.nextval ?? 1);
    return `OC-${String(seq).padStart(4, '0')}`;
  }

  async buscarPorId(id: string) {
    return this.prisma.ocorrencia.findUnique({
      where: { id },
      include: {
        contratacao: {
          include: {
            evento: true,
            perfilFornecedor: true,
            pagamentos: true,
          },
        },
        autor: {
          select: {
            id: true,
            nome: true,
            email: true,
          },
        },
        decididoPor: {
          select: {
            id: true,
            nome: true,
            email: true,
          },
        },
        historico: {
          orderBy: { criadoEm: 'asc' },
        },
      },
    });
  }

  async buscarPorProtocolo(protocolo: string) {
    return this.prisma.ocorrencia.findUnique({
      where: { protocolo },
      include: {
        contratacao: {
          include: {
            evento: true,
            perfilFornecedor: true,
          },
        },
        historico: {
          orderBy: { criadoEm: 'asc' },
        },
      },
    });
  }

  async buscarAbertaPorContratacao(contratacaoId: string) {
    return this.prisma.ocorrencia.findFirst({
      where: {
        contratacaoId,
        status: { in: [StatusOcorrencia.ABERTA, StatusOcorrencia.EM_ANALISE] },
      },
    });
  }

  async criar(
    dados: {
      protocolo: string;
      contratacaoId: string;
      autorId: string;
      papelAutor: PapelAvaliacao;
      tipo: TipoOcorrencia;
      descricao: string;
      evidenciasTexto?: string | null;
    },
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma;

    return client.ocorrencia.create({
      data: {
        protocolo: dados.protocolo,
        contratacaoId: dados.contratacaoId,
        autorId: dados.autorId,
        papelAutor: dados.papelAutor,
        tipo: dados.tipo,
        descricao: dados.descricao,
        evidenciasTexto: dados.evidenciasTexto,
        status: StatusOcorrencia.ABERTA,
        historico: {
          create: {
            atorId: dados.autorId,
            titulo: 'Ocorrência aberta',
            descricao: dados.descricao,
          },
        },
      },
      include: {
        contratacao: {
          include: {
            evento: true,
            perfilFornecedor: true,
          },
        },
        historico: true,
      },
    });
  }

  async adicionarHistorico(
    ocorrenciaId: string,
    atorId: string | null,
    titulo: string,
    descricao: string,
    tx?: Prisma.TransactionClient,
  ) {
    const client = tx ?? this.prisma;
    return client.historicoOcorrencia.create({
      data: {
        ocorrenciaId,
        atorId,
        titulo,
        descricao,
      },
    });
  }

  async atualizar(
    id: string,
    dados: {
      status?: StatusOcorrencia;
      resposta?: string;
      respostaEm?: Date;
      decisao?: DecisaoOcorrencia;
      decisaoJustificativa?: string;
      percentualReembolso?: number | null;
      valorReembolso?: Prisma.Decimal | null;
      valorLiberado?: Prisma.Decimal | null;
      decididoPorId?: string;
      decididoEm?: Date;
    },
    tx?: Prisma.TransactionClient,
  ): Promise<Ocorrencia> {
    const client = tx ?? this.prisma;
    return client.ocorrencia.update({
      where: { id },
      data: dados,
    });
  }

  async listarAdmin(status?: StatusOcorrencia, skip = 0, take = 20) {
    return this.prisma.ocorrencia.findMany({
      where: status ? { status } : undefined,
      skip,
      take,
      orderBy: { criadoEm: 'desc' },
      include: {
        contratacao: {
          include: {
            evento: { select: { id: true, nome: true, data: true } },
            perfilFornecedor: { select: { id: true, nomeComercial: true } },
            pagamentos: true,
          },
        },
        autor: {
          select: { id: true, nome: true, email: true },
        },
        historico: {
          orderBy: { criadoEm: 'asc' },
        },
      },
    });
  }

  async contarAdmin(status?: StatusOcorrencia): Promise<number> {
    return this.prisma.ocorrencia.count({
      where: status ? { status } : undefined,
    });
  }

  async listarPorUsuario(usuarioId: string, status?: StatusOcorrencia, skip = 0, take = 20) {
    const where: Prisma.OcorrenciaWhereInput = {
      ...(status ? { status } : {}),
      OR: [
        { autorId: usuarioId },
        { contratacao: { evento: { organizadorId: usuarioId } } },
        { contratacao: { perfilFornecedor: { usuarioId } } },
      ],
    };

    return this.prisma.ocorrencia.findMany({
      where,
      skip,
      take,
      orderBy: { criadoEm: 'desc' },
      include: {
        contratacao: {
          include: {
            evento: { select: { id: true, nome: true, data: true } },
            perfilFornecedor: { select: { id: true, nomeComercial: true } },
            pagamentos: true,
          },
        },
        autor: {
          select: { id: true, nome: true, email: true },
        },
        historico: {
          orderBy: { criadoEm: 'asc' },
        },
      },
    });
  }

  async contarPorUsuario(usuarioId: string, status?: StatusOcorrencia): Promise<number> {
    const where: Prisma.OcorrenciaWhereInput = {
      ...(status ? { status } : {}),
      OR: [
        { autorId: usuarioId },
        { contratacao: { evento: { organizadorId: usuarioId } } },
        { contratacao: { perfilFornecedor: { usuarioId } } },
      ],
    };

    return this.prisma.ocorrencia.count({ where });
  }
}
