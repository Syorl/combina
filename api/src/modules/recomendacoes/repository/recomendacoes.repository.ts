import { Injectable } from '@nestjs/common';
import {
  CategoriaServico,
  PapelAvaliacao,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusPedidoAgora,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export interface FornecedorResumoDb {
  id: string;
  nomeComercial: string;
  descricao: string;
  cidade: string;
  uf: string;
  municipioId: number;
  bairroId: string | null;
  bairroNome: string | null;
  logoUrl: string | null;
  capaUrl: string | null;
  verificado: boolean;
  notaMedia: number | null;
  totalAvaliacoes: number;
  categorias: string[];
}

@Injectable()
export class RecomendacoesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async buscarPerfilPorId(id: string) {
    return this.prisma.perfilFornecedor.findUnique({
      where: { id },
      include: {
        bairro: true,
        municipio: true,
        servicos: { where: { ativo: true } },
      },
    });
  }

  async buscarCoocorrenciasContratacao(
    fornecedorId: string,
    dataLimite: Date,
  ): Promise<Array<{ perfilFornecedorId: string; totalEventosJuntos: number }>> {
    const contratacoesDoFornecedor = await this.prisma.contratacao.findMany({
      where: {
        perfilFornecedorId: fornecedorId,
        status: StatusContratacao.ATIVA,
        criadoEm: { gte: dataLimite },
      },
      select: { eventoId: true },
    });

    const eventoIds = contratacoesDoFornecedor.map((c: any) => c.eventoId);
    if (eventoIds.length === 0) return [];

    const outrasContratacoes = await this.prisma.contratacao.findMany({
      where: {
        eventoId: { in: eventoIds },
        perfilFornecedorId: { not: fornecedorId },
        status: StatusContratacao.ATIVA,
        perfilFornecedor: {
          statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        },
      },
      select: { perfilFornecedorId: true },
    });

    const contagemPorFornecedor = new Map<string, number>();
    for (const c of outrasContratacoes) {
      contagemPorFornecedor.set(
        c.perfilFornecedorId,
        (contagemPorFornecedor.get(c.perfilFornecedorId) ?? 0) + 1,
      );
    }

    return Array.from(contagemPorFornecedor.entries())
      .map(([perfilFornecedorId, totalEventosJuntos]) => ({
        perfilFornecedorId,
        totalEventosJuntos,
      }))
      .sort((a, b) => b.totalEventosJuntos - a.totalEventosJuntos);
  }

  async buscarCoocorrenciasAgora(
    fornecedorId: string,
    dataLimite: Date,
  ): Promise<Array<{ perfilFornecedorId: string; totalPedidosJuntos: number }>> {
    const pedidosDoFornecedor = await this.prisma.pedidoAgora.findMany({
      where: {
        perfilFornecedorId: fornecedorId,
        status: StatusPedidoAgora.CONCLUIDO,
        criadoEm: { gte: dataLimite },
      },
      select: { clienteId: true },
    });

    const clienteIds = Array.from(new Set(pedidosDoFornecedor.map((p: any) => p.clienteId)));
    if (clienteIds.length === 0) return [];

    const outrosPedidos = await this.prisma.pedidoAgora.findMany({
      where: {
        clienteId: { in: clienteIds },
        perfilFornecedorId: { not: fornecedorId },
        status: StatusPedidoAgora.CONCLUIDO,
        perfilFornecedor: {
          statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        },
      },
      select: { perfilFornecedorId: true },
    });

    const contagemPorFornecedor = new Map<string, number>();
    for (const p of outrosPedidos) {
      contagemPorFornecedor.set(
        p.perfilFornecedorId,
        (contagemPorFornecedor.get(p.perfilFornecedorId) ?? 0) + 1,
      );
    }

    return Array.from(contagemPorFornecedor.entries())
      .map(([perfilFornecedorId, totalPedidosJuntos]) => ({
        perfilFornecedorId,
        totalPedidosJuntos,
      }))
      .sort((a, b) => b.totalPedidosJuntos - a.totalPedidosJuntos);
  }

  async buscarFornecedoresPorIds(ids: string[]): Promise<FornecedorResumoDb[]> {
    if (ids.length === 0) return [];

    const [fornecedores, avaliacoes] = await Promise.all([
      this.prisma.perfilFornecedor.findMany({
        where: {
          id: { in: ids },
          statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        },
        include: {
          bairro: true,
          servicos: {
            where: { ativo: true },
            select: { categoria: true },
          },
        },
      }),
      this.prisma.avaliacao.findMany({
        where: {
          contratacao: { perfilFornecedorId: { in: ids } },
          autor: PapelAvaliacao.ORGANIZADOR,
          revelada: true,
          ocultadaEm: null,
        },
        select: {
          nota: true,
          contratacao: { select: { perfilFornecedorId: true } },
        },
      }),
    ]);

    const notasMap = new Map<string, number[]>();
    for (const a of avaliacoes) {
      const fid = a.contratacao.perfilFornecedorId;
      const list = notasMap.get(fid) ?? [];
      list.push(Number(a.nota));
      notasMap.set(fid, list);
    }

    return fornecedores.map((f: any): FornecedorResumoDb => {
      const notas = notasMap.get(f.id) ?? [];
      const totalAvaliacoes = notas.length;
      const notaMedia =
        totalAvaliacoes > 0
          ? Number((notas.reduce((acc: number, curr: number) => acc + curr, 0) / totalAvaliacoes).toFixed(1))
          : null;

      const categorias: string[] = Array.from(
        new Set(f.servicos.map((s: any) => String(s.categoria))),
      );

      return {
        id: f.id,
        nomeComercial: f.nomeComercial,
        descricao: f.descricao,
        cidade: f.cidade,
        uf: f.uf,
        municipioId: f.municipioId,
        bairroId: f.bairroId,
        bairroNome: f.bairro?.nome ?? null,
        logoUrl: f.logoUrl,
        capaUrl: f.capaUrl,
        verificado: f.verificado,
        notaMedia,
        totalAvaliacoes,
        categorias,
      };
    });
  }

  async buscarFornecedoresPorCategorias(
    categorias: CategoriaServico[],
    filtros: {
      municipioId?: number;
      bairroId?: string;
      excluirId?: string;
      limite?: number;
    },
  ): Promise<FornecedorResumoDb[]> {
    const limite = filtros.limite ?? 6;

    const fornecedores = await this.prisma.perfilFornecedor.findMany({
      where: {
        id: filtros.excluirId ? { not: filtros.excluirId } : undefined,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        municipioId: filtros.municipioId,
        servicos: {
          some: {
            ativo: true,
            categoria: { in: categorias },
          },
        },
      },
      take: limite * 2,
      include: {
        bairro: true,
        servicos: {
          where: { ativo: true },
          select: { categoria: true },
        },
      },
    });

    const ids = fornecedores.map((f: any) => f.id);
    const avaliacoes = ids.length > 0
      ? await this.prisma.avaliacao.findMany({
          where: {
            contratacao: { perfilFornecedorId: { in: ids } },
            autor: PapelAvaliacao.ORGANIZADOR,
            revelada: true,
            ocultadaEm: null,
          },
          select: {
            nota: true,
            contratacao: { select: { perfilFornecedorId: true } },
          },
        })
      : [];

    const notasMap = new Map<string, number[]>();
    for (const a of avaliacoes) {
      const fid = a.contratacao.perfilFornecedorId;
      const list = notasMap.get(fid) ?? [];
      list.push(Number(a.nota));
      notasMap.set(fid, list);
    }

    const mapeados: FornecedorResumoDb[] = fornecedores.map((f: any): FornecedorResumoDb => {
      const notas = notasMap.get(f.id) ?? [];
      const totalAvaliacoes = notas.length;
      const notaMedia =
        totalAvaliacoes > 0
          ? Number((notas.reduce((acc: number, curr: number) => acc + curr, 0) / totalAvaliacoes).toFixed(1))
          : null;

      const cats: string[] = Array.from(
        new Set(f.servicos.map((s: any) => String(s.categoria))),
      );

      return {
        id: f.id,
        nomeComercial: f.nomeComercial,
        descricao: f.descricao,
        cidade: f.cidade,
        uf: f.uf,
        municipioId: f.municipioId,
        bairroId: f.bairroId,
        bairroNome: f.bairro?.nome ?? null,
        logoUrl: f.logoUrl,
        capaUrl: f.capaUrl,
        verificado: f.verificado,
        notaMedia,
        totalAvaliacoes,
        categorias: cats,
      };
    });

    if (filtros.bairroId) {
      mapeados.sort((a: FornecedorResumoDb, b: FornecedorResumoDb) => {
        const mesmoBairroA = a.bairroId === filtros.bairroId ? 1 : 0;
        const mesmoBairroB = b.bairroId === filtros.bairroId ? 1 : 0;
        if (mesmoBairroA !== mesmoBairroB) return mesmoBairroB - mesmoBairroA;
        return (b.notaMedia ?? 0) - (a.notaMedia ?? 0);
      });
    } else {
      mapeados.sort((a: FornecedorResumoDb, b: FornecedorResumoDb) => (b.notaMedia ?? 0) - (a.notaMedia ?? 0));
    }

    return mapeados.slice(0, limite);
  }

  /** Dono do evento ou membro ATIVO da equipe. */
  async usuarioAcessaEvento(eventoId: string, usuarioId: string): Promise<boolean> {
    const evento = await this.prisma.evento.findFirst({
      where: {
        id: eventoId,
        OR: [
          { organizadorId: usuarioId },
          { membros: { some: { usuarioId, status: 'ATIVO' } } },
        ],
      },
      select: { id: true },
    });
    return evento !== null;
  }

  async buscarEventoComCategorias(eventoId: string) {
    return this.prisma.evento.findUnique({
      where: { id: eventoId },
      include: {
        contratacoes: {
          include: {
            perfilFornecedor: {
              include: {
                servicos: { select: { categoria: true } },
              },
            },
          },
        },
        solicitacoes: {
          include: {
            servico: { select: { categoria: true } },
          },
        },
      },
    });
  }

  async buscarHistoricoFornecedoresOrganizador(
    organizadorId: string,
    dataLimite: Date,
  ): Promise<string[]> {
    const contratacoes = await this.prisma.contratacao.findMany({
      where: {
        evento: { organizadorId },
        status: StatusContratacao.ATIVA,
        criadoEm: { gte: dataLimite },
      },
      select: { perfilFornecedorId: true },
    });

    const pedidosAgora = await this.prisma.pedidoAgora.findMany({
      where: {
        clienteId: organizadorId,
        status: StatusPedidoAgora.CONCLUIDO,
        criadoEm: { gte: dataLimite },
      },
      select: { perfilFornecedorId: true },
    });

    const ids = new Set<string>();
    for (const c of contratacoes) ids.add(c.perfilFornecedorId);
    for (const p of pedidosAgora) ids.add(p.perfilFornecedorId);

    return Array.from(ids);
  }

  async buscarFavoritosOrganizador(organizadorId: string): Promise<FornecedorResumoDb[]> {
    const favoritos = await this.prisma.favorito.findMany({
      where: {
        organizadorId,
        perfilFornecedor: {
          statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        },
      },
      include: {
        perfilFornecedor: {
          include: {
            bairro: true,
            servicos: {
              where: { ativo: true },
              select: { categoria: true },
            },
          },
        },
      },
      orderBy: { criadoEm: 'desc' },
    });

    const ids = favoritos.map((f: any) => f.perfilFornecedor.id);
    const avaliacoes = ids.length > 0
      ? await this.prisma.avaliacao.findMany({
          where: {
            contratacao: { perfilFornecedorId: { in: ids } },
            autor: PapelAvaliacao.ORGANIZADOR,
            revelada: true,
            ocultadaEm: null,
          },
          select: {
            nota: true,
            contratacao: { select: { perfilFornecedorId: true } },
          },
        })
      : [];

    const notasMap = new Map<string, number[]>();
    for (const a of avaliacoes) {
      const fid = a.contratacao.perfilFornecedorId;
      const list = notasMap.get(fid) ?? [];
      list.push(Number(a.nota));
      notasMap.set(fid, list);
    }

    return favoritos.map((f: any): FornecedorResumoDb => {
      const forn = f.perfilFornecedor;
      const notas = notasMap.get(forn.id) ?? [];
      const totalAvaliacoes = notas.length;
      const notaMedia =
        totalAvaliacoes > 0
          ? Number((notas.reduce((acc: number, curr: number) => acc + curr, 0) / totalAvaliacoes).toFixed(1))
          : null;

      const categorias: string[] = Array.from(
        new Set(forn.servicos.map((s: any) => String(s.categoria))),
      );

      return {
        id: forn.id,
        nomeComercial: forn.nomeComercial,
        descricao: forn.descricao,
        cidade: forn.cidade,
        uf: forn.uf,
        municipioId: forn.municipioId,
        bairroId: forn.bairroId,
        bairroNome: forn.bairro?.nome ?? null,
        logoUrl: forn.logoUrl,
        capaUrl: forn.capaUrl,
        verificado: forn.verificado,
        notaMedia,
        totalAvaliacoes,
        categorias,
      };
    });
  }

  async buscarItensAgoraPorCategorias(
    categoriasAgora: string[],
    bairroId?: string,
    limite: number = 6,
  ) {
    return this.prisma.itemAgora.findMany({
      where: {
        ativo: true,
        categoria: { in: categoriasAgora as any },
        perfilFornecedor: {
          statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
          disponibilidadeAgora: {
            aberto: true,
          },
        },
      },
      take: limite,
      include: {
        perfilFornecedor: {
          select: {
            id: true,
            nomeComercial: true,
            bairroId: true,
            bairro: { select: { nome: true } },
          },
        },
      },
    });
  }
}
