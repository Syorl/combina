import { Injectable } from '@nestjs/common';
import {
  AlvoDenuncia,
  PerfilUsuario,
  Prisma,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusDenuncia,
  StatusEvento,
  StatusOcorrencia,
  type Denuncia,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { FiltroDenunciasAdminDto } from '../dto/filtro-denuncias-admin.dto';

export interface ResumoAdmin {
  usuariosPorPerfil: Record<PerfilUsuario, number>;
  fornecedoresPorStatus: Record<StatusAprovacaoFornecedor, number>;
  eventosAtivos: number;
  contratacoesAtivas: number;
  denunciasAbertas: number;
  ocorrenciasAbertas: number;
}

@Injectable()
export class ModeracaoRepository {
  constructor(private readonly prisma: PrismaService) {}

  buscarDenunciaPorId(id: string): Promise<Denuncia | null> {
    return this.prisma.denuncia.findUnique({
      where: { id },
    });
  }

  listarDenuncias(
    filtros: FiltroDenunciasAdminDto,
    skip: number,
    take: number,
  ): Promise<Denuncia[]> {
    return this.prisma.denuncia.findMany({
      where: {
        ...(filtros.status ? { status: filtros.status } : {}),
        ...(filtros.alvo ? { alvo: filtros.alvo } : {}),
      },
      orderBy: [{ status: 'asc' }, { criadoEm: 'desc' }],
      skip,
      take,
    });
  }

  contarDenuncias(filtros: FiltroDenunciasAdminDto): Promise<number> {
    return this.prisma.denuncia.count({
      where: {
        ...(filtros.status ? { status: filtros.status } : {}),
        ...(filtros.alvo ? { alvo: filtros.alvo } : {}),
      },
    });
  }

  contarAbertasPorAlvo(alvo: AlvoDenuncia, alvoId: string): Promise<number> {
    return this.prisma.denuncia.count({
      where: {
        alvo,
        alvoId,
        status: StatusDenuncia.ABERTA,
      },
    });
  }

  async obterResumoAlvo(
    alvo: AlvoDenuncia,
    alvoId: string,
  ): Promise<Record<string, any> | null> {
    if (alvo === AlvoDenuncia.PERFIL_FORNECEDOR) {
      const perfil = await this.prisma.perfilFornecedor.findUnique({
        where: { id: alvoId },
        select: {
          nomeComercial: true,
          cidade: true,
          uf: true,
          statusAprovacao: true,
        },
      });
      return perfil ? { nomeComercial: perfil.nomeComercial, cidade: perfil.cidade, uf: perfil.uf, statusAprovacao: perfil.statusAprovacao } : null;
    }

    if (alvo === AlvoDenuncia.AVALIACAO) {
      const avaliacao = await this.prisma.avaliacao.findUnique({
        where: { id: alvoId },
        select: {
          nota: true,
          comentario: true,
          ocultadaEm: true,
        },
      });
      return avaliacao
        ? {
            nota: avaliacao.nota,
            comentario: avaliacao.comentario,
            ocultada: avaliacao.ocultadaEm !== null,
          }
        : null;
    }

    if (alvo === AlvoDenuncia.MENSAGEM) {
      const mensagem = await this.prisma.mensagem.findUnique({
        where: { id: alvoId },
        select: {
          texto: true,
          ocultadaEm: true,
        },
      });
      return mensagem
        ? {
            texto: mensagem.texto,
            ocultada: mensagem.ocultadaEm !== null,
          }
        : null;
    }

    return null;
  }

  buscarAvaliacao(id: string) {
    return this.prisma.avaliacao.findUnique({ where: { id } });
  }

  restaurarAvaliacao(id: string) {
    return this.prisma.avaliacao.update({
      where: { id },
      data: { ocultadaEm: null },
    });
  }

  buscarMensagem(id: string) {
    return this.prisma.mensagem.findUnique({ where: { id } });
  }

  restaurarMensagem(id: string) {
    return this.prisma.mensagem.update({
      where: { id },
      data: { ocultadaEm: null },
    });
  }

  async executarDecisaoTransacional(params: {
    denunciaId: string;
    alvo: AlvoDenuncia;
    alvoId: string;
    novoStatus: StatusDenuncia;
    decisao: string;
    decididaPorId: string;
    ocultarAlvo?: boolean;
  }): Promise<Denuncia> {
    const agora = new Date();

    return this.prisma.$transaction(async (tx) => {
      if (params.ocultarAlvo) {
        if (params.alvo === AlvoDenuncia.AVALIACAO) {
          await tx.avaliacao.update({
            where: { id: params.alvoId },
            data: { ocultadaEm: agora },
          });
        } else if (params.alvo === AlvoDenuncia.MENSAGEM) {
          await tx.mensagem.update({
            where: { id: params.alvoId },
            data: { ocultadaEm: agora },
          });
        }
      }

      // Fecha TODAS as denúncias abertas do mesmo alvo
      await tx.denuncia.updateMany({
        where: {
          alvo: params.alvo,
          alvoId: params.alvoId,
          status: StatusDenuncia.ABERTA,
        },
        data: {
          status: params.novoStatus,
          decisao: params.decisao,
          decididaPorId: params.decididaPorId,
          decididaEm: agora,
        },
      });

      return tx.denuncia.findUniqueOrThrow({
        where: { id: params.denunciaId },
      });
    });
  }

  async obterResumoGeral(): Promise<ResumoAdmin> {
    const [usuariosGrupos, fornecedoresGrupos, eventosAtivos, contratacoesAtivas, denunciasAbertas, ocorrenciasAbertas] =
      await Promise.all([
        this.prisma.usuario.groupBy({
          by: ['perfil'],
          _count: { _all: true },
        }),
        this.prisma.perfilFornecedor.groupBy({
          by: ['statusAprovacao'],
          _count: { _all: true },
        }),
        this.prisma.evento.count({
          where: { status: StatusEvento.ATIVO },
        }),
        this.prisma.contratacao.count({
          where: { status: StatusContratacao.ATIVA },
        }),
        this.prisma.denuncia.count({
          where: { status: StatusDenuncia.ABERTA },
        }),
        this.prisma.ocorrencia.count({
          where: { status: { in: [StatusOcorrencia.ABERTA, StatusOcorrencia.EM_ANALISE] } },
        }),
      ]);

    const usuariosPorPerfil: Record<PerfilUsuario, number> = {
      [PerfilUsuario.ORGANIZADOR]: 0,
      [PerfilUsuario.FORNECEDOR]: 0,
      [PerfilUsuario.ADMIN]: 0,
    };
    for (const u of usuariosGrupos) {
      usuariosPorPerfil[u.perfil] = u._count._all;
    }

    const fornecedoresPorStatus: Record<StatusAprovacaoFornecedor, number> = {
      [StatusAprovacaoFornecedor.PENDENTE]: 0,
      [StatusAprovacaoFornecedor.APROVADO]: 0,
      [StatusAprovacaoFornecedor.REJEITADO]: 0,
      [StatusAprovacaoFornecedor.SUSPENSO]: 0,
    };
    for (const f of fornecedoresGrupos) {
      fornecedoresPorStatus[f.statusAprovacao] = f._count._all;
    }

    return {
      usuariosPorPerfil,
      fornecedoresPorStatus,
      eventosAtivos,
      contratacoesAtivas,
      denunciasAbertas,
      ocorrenciasAbertas,
    };
  }
}
