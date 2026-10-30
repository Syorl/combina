import { Injectable } from '@nestjs/common';
import {
  AlvoDenuncia,
  MotivoDenuncia,
  Prisma,
  StatusDenuncia,
  type Denuncia,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export const SELECAO_DENUNCIA_CRIADA = {
  id: true,
  alvo: true,
  alvoId: true,
  motivo: true,
  descricao: true,
  status: true,
  criadoEm: true,
} as const satisfies Prisma.DenunciaSelect;

export type DenunciaCriadaProjetada = Prisma.DenunciaGetPayload<{
  select: typeof SELECAO_DENUNCIA_CRIADA;
}>;

export const SELECAO_MINHA_DENUNCIA = {
  id: true,
  alvo: true,
  motivo: true,
  descricao: true,
  status: true,
  decisao: true,
  decididaEm: true,
  criadoEm: true,
} as const satisfies Prisma.DenunciaSelect;

export type MinhaDenunciaProjetada = Prisma.DenunciaGetPayload<{
  select: typeof SELECAO_MINHA_DENUNCIA;
}>;

@Injectable()
export class DenunciasRepository {
  constructor(private readonly prisma: PrismaService) {}

  criar(dados: {
    denuncianteId: string;
    alvo: AlvoDenuncia;
    alvoId: string;
    motivo: MotivoDenuncia;
    descricao?: string;
  }): Promise<DenunciaCriadaProjetada> {
    return this.prisma.denuncia.create({
      data: dados,
      select: SELECAO_DENUNCIA_CRIADA,
    });
  }

  buscarAbertaDoDenunciante(
    denuncianteId: string,
    alvo: AlvoDenuncia,
    alvoId: string,
  ): Promise<Denuncia | null> {
    return this.prisma.denuncia.findFirst({
      where: {
        denuncianteId,
        alvo,
        alvoId,
        status: StatusDenuncia.ABERTA,
      },
    });
  }

  contarDenunciasHoje(denuncianteId: string, inicioDoDia: Date): Promise<number> {
    return this.prisma.denuncia.count({
      where: {
        denuncianteId,
        criadoEm: { gte: inicioDoDia },
      },
    });
  }

  listarPorDenunciante(
    denuncianteId: string,
    skip: number,
    take: number,
  ): Promise<MinhaDenunciaProjetada[]> {
    return this.prisma.denuncia.findMany({
      where: { denuncianteId },
      select: SELECAO_MINHA_DENUNCIA,
      orderBy: { criadoEm: 'desc' },
      skip,
      take,
    });
  }

  contarPorDenunciante(denuncianteId: string): Promise<number> {
    return this.prisma.denuncia.count({
      where: { denuncianteId },
    });
  }

  buscarPerfilFornecedor(id: string) {
    return this.prisma.perfilFornecedor.findUnique({
      where: { id },
      select: {
        id: true,
        usuarioId: true,
        statusAprovacao: true,
      },
    });
  }

  buscarAvaliacao(id: string) {
    return this.prisma.avaliacao.findUnique({
      where: { id },
      select: {
        id: true,
        autor: true,
        ocultadaEm: true,
        contratacao: {
          select: {
            evento: {
              select: {
                organizadorId: true,
              },
            },
            perfilFornecedor: {
              select: {
                usuarioId: true,
                statusAprovacao: true,
              },
            },
          },
        },
      },
    });
  }

  buscarMensagem(id: string) {
    return this.prisma.mensagem.findUnique({
      where: { id },
      select: {
        id: true,
        autorId: true,
        ocultadaEm: true,
        solicitacao: {
          select: {
            evento: {
              select: {
                organizadorId: true,
              },
            },
            perfilFornecedor: {
              select: {
                usuarioId: true,
              },
            },
          },
        },
      },
    });
  }
}
