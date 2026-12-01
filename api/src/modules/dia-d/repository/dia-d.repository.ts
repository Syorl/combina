import { Injectable } from '@nestjs/common';
import {
  EtapaDiaD,
  StatusContratacao,
  type Contratacao,
  type Evento,
  type StatusDiaDFornecedor,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

@Injectable()
export class DiaDRepository {
  constructor(private readonly prisma: PrismaService) {}

  async buscarEventoComDetalhesDiaD(eventoId: string) {
    return this.prisma.evento.findUnique({
      where: { id: eventoId },
      include: {
        organizador: {
          select: { id: true, nome: true, telefone: true },
        },
        membros: {
          where: { status: 'ATIVO' },
          select: { usuarioId: true },
        },
        itensCronograma: {
          orderBy: { inicio: 'asc' },
        },
        contratacoes: {
          where: { status: StatusContratacao.ATIVA },
          include: {
            perfilFornecedor: {
              select: {
                id: true,
                nomeComercial: true,
                telefone: true,
                usuarioId: true,
                usuario: { select: { id: true, nome: true } },
              },
            },
            proposta: {
              include: {
                solicitacao: {
                  select: { id: true, servico: { select: { categoria: true, titulo: true } } },
                },
              },
            },
            historicoDiaD: {
              include: {
                autor: { select: { id: true, nome: true } },
              },
              orderBy: { criadoEm: 'desc' },
            },
          },
        },
        tarefas: {
          include: {
            responsavelUsuario: { select: { id: true, nome: true } },
          },
          orderBy: [{ status: 'asc' }, { prazo: 'asc' }],
        },
      },
    });
  }

  async buscarContratacaoDiaD(contratacaoId: string) {
    return this.prisma.contratacao.findUnique({
      where: { id: contratacaoId },
      include: {
        evento: {
          include: {
            organizador: { select: { id: true, nome: true } },
            membros: { where: { status: 'ATIVO' }, select: { usuarioId: true } },
          },
        },
        perfilFornecedor: {
          include: {
            usuario: { select: { id: true, nome: true } },
          },
        },
        proposta: {
          include: {
            solicitacao: { select: { id: true } },
          },
        },
        historicoDiaD: {
          include: {
            autor: { select: { id: true, nome: true } },
          },
          orderBy: { criadoEm: 'desc' },
        },
      },
    });
  }

  async atualizarStatusContratacao(
    contratacaoId: string,
    etapa: EtapaDiaD,
    autorId: string,
  ): Promise<{ contratacao: Contratacao; statusRegistro: StatusDiaDFornecedor }> {
    return this.prisma.$transaction(async (tx) => {
      const contratacao = await tx.contratacao.update({
        where: { id: contratacaoId },
        data: { etapaDiaD: etapa },
      });

      const statusRegistro = await tx.statusDiaDFornecedor.create({
        data: {
          contratacaoId,
          etapa,
          autorId,
        },
      });

      return { contratacao, statusRegistro };
    });
  }
}
