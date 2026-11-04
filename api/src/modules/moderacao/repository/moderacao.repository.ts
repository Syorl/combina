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
  StatusPagamento,
  type Denuncia,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { FiltroDenunciasAdminDto } from '../dto/filtro-denuncias-admin.dto';

export interface PontoSerieAdmin {
  data: string;
  usuariosNovos: number;
  pedidos: number;
  contratacoes: number;
}

export interface MetricasAdminResultado {
  periodo: string;
  periodoDias: number;
  usuariosNovos: number;
  fornecedores: {
    ativos: number;
    pendentes: number;
  };
  fornecedoresAtivos: number;
  fornecedoresPendentes: number;
  pedidos: number;
  contratacoes: number;
  valorEmCustodia: string;
  ocorrenciasAbertas: number;
  denunciasPendentes: number;
  topCategorias: Array<{ categoria: string; total: number }>;
  topCidades: Array<{ cidade: string; uf: string; total: number }>;
  series: PontoSerieAdmin[];
}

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

  async obterMetricas(periodoParam: string | number = '30d'): Promise<MetricasAdminResultado> {
    let dias = 30;
    let agrupamento: 'dia' | 'mes' = 'dia';
    let rotuloPeriodo = '30d';

    if (typeof periodoParam === 'number') {
      dias = periodoParam;
      rotuloPeriodo = `${dias}d`;
      if (dias >= 360) {
        agrupamento = 'mes';
        rotuloPeriodo = '12m';
      }
    } else if (typeof periodoParam === 'string') {
      const normalizado = periodoParam.trim().toLowerCase();
      if (normalizado === '90d') {
        dias = 90;
        rotuloPeriodo = '90d';
        agrupamento = 'dia';
      } else if (normalizado === '12m' || normalizado === '365d') {
        dias = 365;
        rotuloPeriodo = '12m';
        agrupamento = 'mes';
      } else if (/^\d+$/.test(normalizado)) {
        dias = Number(normalizado);
        rotuloPeriodo = `${dias}d`;
        if (dias >= 360) {
          agrupamento = 'mes';
          rotuloPeriodo = '12m';
        }
      } else {
        dias = 30;
        rotuloPeriodo = '30d';
        agrupamento = 'dia';
      }
    }

    const dataInicio = new Date(Date.now() - dias * 24 * 60 * 60 * 1000);

    const [
      usuariosNovos,
      usuariosLista,
      fornecedoresAtivos,
      fornecedoresPendentes,
      pedidosCount,
      pedidosLista,
      contratacoesCount,
      contratacoesLista,
      aggCustodia,
      ocorrenciasAbertas,
      denunciasPendentes,
      solicitacoesCategorias,
      cidadesFornecedores,
    ] = await Promise.all([
      this.prisma.usuario.count({ where: { criadoEm: { gte: dataInicio } } }),
      this.prisma.usuario.findMany({
        where: { criadoEm: { gte: dataInicio } },
        select: { criadoEm: true },
      }),
      this.prisma.perfilFornecedor.count({
        where: { statusAprovacao: StatusAprovacaoFornecedor.APROVADO },
      }),
      this.prisma.perfilFornecedor.count({
        where: { statusAprovacao: StatusAprovacaoFornecedor.PENDENTE },
      }),
      this.prisma.solicitacao.count({ where: { criadoEm: { gte: dataInicio } } }),
      this.prisma.solicitacao.findMany({
        where: { criadoEm: { gte: dataInicio } },
        select: { criadoEm: true },
      }),
      this.prisma.contratacao.count({ where: { criadoEm: { gte: dataInicio } } }),
      this.prisma.contratacao.findMany({
        where: { criadoEm: { gte: dataInicio } },
        select: { criadoEm: true },
      }),
      this.prisma.pagamento.aggregate({
        where: { status: StatusPagamento.EM_CUSTODIA },
        _sum: { valor: true },
      }),
      this.prisma.ocorrencia.count({
        where: { status: { in: [StatusOcorrencia.ABERTA, StatusOcorrencia.EM_ANALISE] } },
      }),
      this.prisma.denuncia.count({
        where: { status: StatusDenuncia.ABERTA },
      }),
      this.prisma.solicitacao.findMany({
        where: { criadoEm: { gte: dataInicio }, servicoId: { not: null } },
        select: { servico: { select: { categoria: true } } },
      }),
      this.prisma.perfilFornecedor.groupBy({
        by: ['cidade', 'uf'],
        _count: { _all: true },
        orderBy: { _count: { cidade: 'desc' } },
        take: 5,
      }),
    ]);

    const valorEmCustodia = (aggCustodia._sum.valor ?? new Prisma.Decimal(0)).toFixed(2);

    // Top Categorias
    const contagemCategorias: Record<string, number> = {};
    for (const s of solicitacoesCategorias) {
      if (s.servico?.categoria) {
        contagemCategorias[s.servico.categoria] = (contagemCategorias[s.servico.categoria] || 0) + 1;
      }
    }
    if (Object.keys(contagemCategorias).length === 0) {
      const todosServicos = await this.prisma.servico.findMany({
        select: { categoria: true },
      });
      for (const s of todosServicos) {
        contagemCategorias[s.categoria] = (contagemCategorias[s.categoria] || 0) + 1;
      }
    }
    const topCategorias = Object.entries(contagemCategorias)
      .map(([categoria, total]) => ({ categoria, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);

    // Top Cidades
    const topCidades = cidadesFornecedores.map((c) => ({
      cidade: c.cidade,
      uf: c.uf,
      total: c._count._all,
    }));

    // Séries
    const formatarChave = (d: Date): string => {
      const ano = d.getUTCFullYear();
      const mes = String(d.getUTCMonth() + 1).padStart(2, '0');
      if (agrupamento === 'mes') {
        return `${ano}-${mes}`;
      }
      const dia = String(d.getUTCDate()).padStart(2, '0');
      return `${ano}-${mes}-${dia}`;
    };

    const mapaSeries = new Map<
      string,
      {
        data: string;
        usuariosNovos: number;
        pedidos: number;
        contratacoes: number;
      }
    >();

    const obterOuCriarPonto = (chave: string) => {
      let ponto = mapaSeries.get(chave);
      if (!ponto) {
        ponto = {
          data: chave,
          usuariosNovos: 0,
          pedidos: 0,
          contratacoes: 0,
        };
        mapaSeries.set(chave, ponto);
      }
      return ponto;
    };

    for (const u of usuariosLista) {
      obterOuCriarPonto(formatarChave(u.criadoEm)).usuariosNovos += 1;
    }
    for (const s of pedidosLista) {
      obterOuCriarPonto(formatarChave(s.criadoEm)).pedidos += 1;
    }
    for (const c of contratacoesLista) {
      obterOuCriarPonto(formatarChave(c.criadoEm)).contratacoes += 1;
    }

    const series = Array.from(mapaSeries.values())
      .sort((a, b) => a.data.localeCompare(b.data));

    return {
      periodo: rotuloPeriodo,
      periodoDias: dias,
      usuariosNovos,
      fornecedores: {
        ativos: fornecedoresAtivos,
        pendentes: fornecedoresPendentes,
      },
      fornecedoresAtivos,
      fornecedoresPendentes,
      pedidos: pedidosCount,
      contratacoes: contratacoesCount,
      valorEmCustodia,
      ocorrenciasAbertas,
      denunciasPendentes,
      topCategorias,
      topCidades,
      series,
    };
  }
}
