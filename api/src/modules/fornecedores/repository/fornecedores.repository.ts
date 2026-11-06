import { Injectable } from '@nestjs/common';
import {
  CategoriaServico,
  PapelAvaliacao,
  PapelCancelamento,
  PapelCancelamentoAgora,
  PerfilUsuario,
  Prisma,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  type PerfilFornecedor,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export interface FotoPortfolioPublica {
  id: string;
  url: string;
  urlMiniatura: string;
  largura: number;
  altura: number;
  descricaoAlt: string;
  tipoEvento: string | null;
}

export interface FornecedorPublico {
  id: string;
  nomeComercial: string;
  descricao: string;
  cidade: string;
  uf: string;
  bairro: string | null;
  bairroId?: string | null;
  raioAtendimentoKm: number;
  municipioId: number;
  latitude: number;
  longitude: number;
  distanciaKm: number | null;
  verificado: boolean;
  respondeRapido?: boolean;
  logoUrl: string | null;
  capaUrl: string | null;
  favorito: boolean;
  cancelamentosPeloFornecedor: number;
  cancelamentosEmCimaDaHora?: number;
  notaMedia: number | null;
  totalAvaliacoes: number;
  superFornecedor?: boolean;
  selos?: string[];
  precoAPartirDe?: number | null;
  servicos: Array<{
    id: string;
    categoria: CategoriaServico;
    titulo: string;
    descricao: string;
    precoBase: Prisma.Decimal | null;
  }>;
  fotos?: FotoPortfolioPublica[];
}

export interface FiltrosMarketplace {
  categoria?: CategoriaServico;
  uf?: string;
  cidade?: string;
  busca?: string;
  municipioId?: number;
  bairroId?: string;
  data?: string;
  precoMax?: number;
}

const SELECAO_PUBLICA = {
  id: true,
  nomeComercial: true,
  descricao: true,
  cidade: true,
  uf: true,
  bairroId: true,
  bairro: {
    select: {
      id: true,
      nome: true,
      latitude: true,
      longitude: true,
    },
  },
  raioAtendimentoKm: true,
  municipioId: true,
  verificado: true,
  logoUrl: true,
  capaUrl: true,
  municipio: {
    select: {
      latitude: true,
      longitude: true,
    },
  },
  servicos: {
    where: { ativo: true },
    select: {
      id: true,
      categoria: true,
      titulo: true,
      descricao: true,
      precoBase: true,
    },
  },
} as const;

@Injectable()
export class FornecedoresRepository {
  constructor(private readonly prisma: PrismaService) {}

  buscarPorUsuarioId(usuarioId: string): Promise<PerfilFornecedor | null> {
    return this.prisma.perfilFornecedor.findUnique({
      where: { usuarioId },
      include: { servicos: true, bairro: true },
    });
  }

  async buscarPorId(id: string): Promise<PerfilFornecedor | null> {
    const perfil = await this.prisma.perfilFornecedor.findUnique({
      where: { id },
      include: { servicos: true, bairro: true },
    });
    if (!perfil) return null;

    try {
      const inativas = await this.prisma.categoriaCatalogo.findMany({
        where: { ativa: false },
        select: { categoria: true },
      });
      if (inativas.length > 0) {
        const setInativas = new Set(inativas.map((c) => c.categoria));
        perfil.servicos = perfil.servicos.filter((s) => !setInativas.has(s.categoria));
      }
    } catch {}

    return perfil;
  }

  criar(dados: Prisma.PerfilFornecedorUncheckedCreateInput): Promise<PerfilFornecedor> {
    return this.prisma.perfilFornecedor.create({ data: dados });
  }

  atualizar(id: string, dados: Prisma.PerfilFornecedorUncheckedUpdateInput): Promise<PerfilFornecedor> {
    return this.prisma.perfilFornecedor.update({
      where: { id },
      data: dados,
    });
  }

  async marcarVerificado(id: string, adminId?: string): Promise<PerfilFornecedor> {
    const agora = new Date();
    const [atualizado] = await this.prisma.$transaction([
      this.prisma.perfilFornecedor.update({
        where: { id },
        data: { verificado: true },
      }),
      this.prisma.verificacaoFornecedor.updateMany({
        where: { perfilFornecedorId: id },
        data: {
          status: 'APROVADO',
          analisadoPorId: adminId ?? null,
          analisadoEm: agora,
        },
      }),
    ]);
    return atualizado;
  }

  private async montarWhereMarketplace(filtros: FiltrosMarketplace): Promise<Prisma.PerfilFornecedorWhereInput> {
    let inativas: any[] = [];
    try {
      inativas = await this.prisma.categoriaCatalogo.findMany({
        where: { ativa: false },
        select: { categoria: true },
      });
    } catch {}
    const listaInativas = inativas.map((c) => c.categoria);

    if (filtros.categoria && listaInativas.includes(filtros.categoria)) {
      return { id: '00000000-0000-0000-0000-000000000000' };
    }

    let dataInicioDia: Date | undefined;
    let dataFimDia: Date | undefined;
    if (filtros.data) {
      const dataFiltro = new Date(filtros.data);
      dataInicioDia = new Date(
        Date.UTC(
          dataFiltro.getUTCFullYear(),
          dataFiltro.getUTCMonth(),
          dataFiltro.getUTCDate(),
          0,
          0,
          0,
          0,
        ),
      );
      dataFimDia = new Date(
        Date.UTC(
          dataFiltro.getUTCFullYear(),
          dataFiltro.getUTCMonth(),
          dataFiltro.getUTCDate(),
          23,
          59,
          59,
          999,
        ),
      );
    }

    return {
      statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      usuario: { bloqueadoEm: null },
      ...(filtros.uf && { uf: filtros.uf }),
      ...(filtros.cidade && { cidade: { contains: filtros.cidade, mode: 'insensitive' } }),
      ...(filtros.busca && { nomeComercial: { contains: filtros.busca, mode: 'insensitive' } }),
      ...(filtros.categoria && {
        servicos: {
          some: {
            categoria: filtros.categoria,
            ativo: true,
          },
        },
      }),
      ...(dataInicioDia && dataFimDia && {
        bloqueiosAgenda: {
          none: {
            dataInicio: { lte: dataFimDia },
            dataFim: { gte: dataInicioDia },
          },
        },
      }),
      ...(filtros.precoMax !== undefined && filtros.precoMax !== null && {
        pacotes: {
          some: {
            ativo: true,
            precoAPartirDe: { lte: filtros.precoMax },
          },
        },
      }),
    };
  }

  async listarMarketplace(
    filtros: FiltrosMarketplace,
    skip: number,
    take: number,
    usuarioId?: string,
  ): Promise<FornecedorPublico[]> {
    if (filtros.bairroId || filtros.municipioId) {
      return this.listarMarketplacePorRaio(filtros, skip, take, usuarioId);
    }

    const fornecedores = await this.prisma.perfilFornecedor.findMany({
      where: await this.montarWhereMarketplace(filtros),
      select: SELECAO_PUBLICA,
      orderBy: { nomeComercial: 'asc' },
      skip,
      take,
    });

    if (fornecedores.length === 0) {
      return [];
    }

    return this.enriquecerFornecedores(
      fornecedores.map((f) => ({
        id: f.id,
        nomeComercial: f.nomeComercial,
        descricao: f.descricao,
        cidade: f.cidade,
        uf: f.uf,
        bairro: f.bairro?.nome ?? null,
        bairroId: f.bairroId ?? null,
        raioAtendimentoKm: f.raioAtendimentoKm,
        municipioId: f.municipioId,
        verificado: f.verificado,
        logoUrl: f.logoUrl,
        capaUrl: f.capaUrl,
        latitude: Number(f.bairro?.latitude ?? f.municipio.latitude),
        longitude: Number(f.bairro?.longitude ?? f.municipio.longitude),
        distanciaKm: null,
        servicos: f.servicos,
      })),
      usuarioId,
    );
  }

  private async listarMarketplacePorRaio(
    filtros: FiltrosMarketplace,
    skip: number,
    take: number,
    usuarioId?: string,
  ): Promise<FornecedorPublico[]> {
    let latOrigem: number;
    let lonOrigem: number;

    if (filtros.bairroId) {
      const bairroOrigem = await this.prisma.bairro.findUnique({
        where: { id: filtros.bairroId },
      });

      if (!bairroOrigem) {
        return [];
      }

      latOrigem = Number(bairroOrigem.latitude);
      lonOrigem = Number(bairroOrigem.longitude);
    } else if (filtros.municipioId) {
      const municipioOrigem = await this.prisma.municipio.findUnique({
        where: { codigoIbge: filtros.municipioId },
      });

      if (!municipioOrigem) {
        return [];
      }

      latOrigem = Number(municipioOrigem.latitude);
      lonOrigem = Number(municipioOrigem.longitude);
    } else {
      return [];
    }

    const condicoes: Prisma.Sql[] = [
      Prisma.sql`pf.status_aprovacao = 'APROVADO'::"StatusAprovacaoFornecedor"`,
      Prisma.sql`u.bloqueado_em IS NULL`,
      Prisma.sql`(
        6371 * 2 * ASIN(SQRT(
          POWER(SIN(RADIANS(COALESCE(b.latitude, m.latitude) - ${latOrigem}) / 2), 2) +
          COS(RADIANS(${latOrigem})) * COS(RADIANS(COALESCE(b.latitude, m.latitude))) *
          POWER(SIN(RADIANS(COALESCE(b.longitude, m.longitude) - ${lonOrigem}) / 2), 2)
        ))
      ) <= pf.raio_atendimento_km`,
    ];

    if (filtros.uf) {
      condicoes.push(Prisma.sql`pf.uf = ${filtros.uf}`);
    }
    if (filtros.cidade) {
      condicoes.push(Prisma.sql`pf.cidade ILIKE ${'%' + filtros.cidade + '%'}`);
    }
    if (filtros.busca) {
      condicoes.push(Prisma.sql`pf.nome_comercial ILIKE ${'%' + filtros.busca + '%'}`);
    }
    if (filtros.categoria) {
      condicoes.push(Prisma.sql`EXISTS (
        SELECT 1 FROM "servicos" s
        WHERE s.perfil_fornecedor_id = pf.id
          AND s.categoria = ${filtros.categoria}::"CategoriaServico"
          AND s.ativo = true
      )`);
    }

    if (filtros.data) {
      const dataFiltro = new Date(filtros.data);
      const dataInicioDia = new Date(
        Date.UTC(
          dataFiltro.getUTCFullYear(),
          dataFiltro.getUTCMonth(),
          dataFiltro.getUTCDate(),
          0,
          0,
          0,
          0,
        ),
      );
      const dataFimDia = new Date(
        Date.UTC(
          dataFiltro.getUTCFullYear(),
          dataFiltro.getUTCMonth(),
          dataFiltro.getUTCDate(),
          23,
          59,
          59,
          999,
        ),
      );
      condicoes.push(Prisma.sql`NOT EXISTS (
        SELECT 1 FROM "bloqueios_agenda" ba
        WHERE ba.perfil_fornecedor_id = pf.id
          AND ba.data_inicio <= ${dataFimDia}::date
          AND ba.data_fim >= ${dataInicioDia}::date
      )`);
    }

    if (filtros.precoMax !== undefined && filtros.precoMax !== null) {
      condicoes.push(Prisma.sql`EXISTS (
        SELECT 1 FROM "pacotes" pac
        WHERE pac.perfil_fornecedor_id = pf.id
          AND pac.ativo = true
          AND pac.preco_a_partir_de <= ${filtros.precoMax}
      )`);
    }

    const whereClause = Prisma.join(condicoes, ' AND ');

    const linhas = await this.prisma.$queryRaw<
      Array<{
        id: string;
        nomeComercial: string;
        descricao: string;
        cidade: string;
        uf: string;
        bairro: string | null;
        bairroId: string | null;
        raioAtendimentoKm: number;
        municipioId: number;
        verificado: boolean;
        logoUrl: string | null;
        capaUrl: string | null;
        latitude: Prisma.Decimal;
        longitude: Prisma.Decimal;
        distanciaKm: number;
      }>
    >(Prisma.sql`
      SELECT
        pf.id,
        pf.nome_comercial AS "nomeComercial",
        pf.descricao,
        pf.cidade,
        pf.uf,
        b.nome AS "bairro",
        pf.bairro_id AS "bairroId",
        pf.raio_atendimento_km AS "raioAtendimentoKm",
        pf.municipio_id AS "municipioId",
        pf.verificado,
        pf.logo_url AS "logoUrl",
        pf.capa_url AS "capaUrl",
        COALESCE(b.latitude, m.latitude) AS latitude,
        COALESCE(b.longitude, m.longitude) AS longitude,
        ROUND(
          6371 * 2 * ASIN(SQRT(
            POWER(SIN(RADIANS(COALESCE(b.latitude, m.latitude) - ${latOrigem}) / 2), 2) +
            COS(RADIANS(${latOrigem})) * COS(RADIANS(COALESCE(b.latitude, m.latitude))) *
            POWER(SIN(RADIANS(COALESCE(b.longitude, m.longitude) - ${lonOrigem}) / 2), 2)
          ))
        )::INTEGER AS "distanciaKm"
      FROM "perfis_fornecedor" pf
      INNER JOIN "municipios" m ON pf.municipio_id = m.codigo_ibge
      LEFT JOIN "bairros" b ON pf.bairro_id = b.id
      INNER JOIN "usuarios" u ON pf.usuario_id = u.id
      WHERE ${whereClause}
      ORDER BY "distanciaKm" ASC, pf.nome_comercial ASC
      LIMIT ${take} OFFSET ${skip};
    `);

    if (linhas.length === 0) {
      return [];
    }

    const fornecedorIds = linhas.map((l) => l.id);

    let inativas: any[] = [];
    try {
      inativas = await this.prisma.categoriaCatalogo.findMany({
        where: { ativa: false },
        select: { categoria: true },
      });
    } catch {}
    const listaInativas = inativas.map((c) => c.categoria);

    const servicos = await this.prisma.servico.findMany({
      where: {
        perfilFornecedorId: { in: fornecedorIds },
        ativo: true,
        ...(listaInativas.length > 0 && { categoria: { notIn: listaInativas } }),
      },
      select: {
        id: true,
        perfilFornecedorId: true,
        categoria: true,
        titulo: true,
        descricao: true,
        precoBase: true,
      },
    });

    const servicosMap = new Map<string, Array<{
      id: string;
      categoria: CategoriaServico;
      titulo: string;
      descricao: string;
      precoBase: Prisma.Decimal | null;
    }>>();

    for (const s of servicos) {
      const lista = servicosMap.get(s.perfilFornecedorId) ?? [];
      lista.push({
        id: s.id,
        categoria: s.categoria,
        titulo: s.titulo,
        descricao: s.descricao,
        precoBase: s.precoBase,
      });
      servicosMap.set(s.perfilFornecedorId, lista);
    }

    return this.enriquecerFornecedores(
      linhas.map((l) => ({
        id: l.id,
        nomeComercial: l.nomeComercial,
        descricao: l.descricao,
        cidade: l.cidade,
        uf: l.uf,
        bairro: l.bairro,
        raioAtendimentoKm: l.raioAtendimentoKm,
        municipioId: l.municipioId,
        verificado: l.verificado,
        logoUrl: l.logoUrl,
        capaUrl: l.capaUrl,
        latitude: Number(l.latitude),
        longitude: Number(l.longitude),
        distanciaKm: Number(l.distanciaKm),
        servicos: servicosMap.get(l.id) ?? [],
      })),
      usuarioId,
    );
  }

  private async enriquecerFornecedores(
    fornecedores: Array<
      Omit<FornecedorPublico, 'cancelamentosPeloFornecedor' | 'notaMedia' | 'totalAvaliacoes' | 'fotos' | 'favorito'>
    >,
    usuarioId?: string,
  ): Promise<FornecedorPublico[]> {
    if (fornecedores.length === 0) {
      return [];
    }

    const fornecedorIds = fornecedores.map((f) => f.id);

    const trintaDiasAtras = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [cancelamentos, avaliacoes, fotos, favoritos, menoresPrecos, solicitacoesRecentes] = await Promise.all([
      this.prisma.contratacao.groupBy({
        by: ['perfilFornecedorId'],
        where: {
          perfilFornecedorId: { in: fornecedorIds },
          status: StatusContratacao.CANCELADA,
          canceladoPor: PapelCancelamento.FORNECEDOR,
        },
        _count: { _all: true },
      }),
      this.prisma.avaliacao.findMany({
        where: {
          contratacao: { perfilFornecedorId: { in: fornecedorIds } },
          autor: PapelAvaliacao.ORGANIZADOR,
          revelada: true,
          ocultadaEm: null,
        },
        select: {
          nota: true,
          contratacao: {
            select: { perfilFornecedorId: true },
          },
        },
      }),
      this.prisma.fotoPortfolio.findMany({
        where: {
          perfilFornecedorId: { in: fornecedorIds },
          descricaoAlt: { not: null },
        },
        orderBy: [{ ordem: 'asc' }, { criadoEm: 'asc' }],
        select: {
          id: true,
          perfilFornecedorId: true,
          arquivo: true,
          miniatura: true,
          largura: true,
          altura: true,
          descricaoAlt: true,
          tipoEvento: true,
          ordem: true,
        },
      }),
      usuarioId
        ? this.prisma.favorito.findMany({
            where: {
              organizadorId: usuarioId,
              perfilFornecedorId: { in: fornecedorIds },
            },
            select: { perfilFornecedorId: true },
          })
        : Promise.resolve([]),
      this.prisma.pacote.groupBy({
        by: ['perfilFornecedorId'],
        where: {
          perfilFornecedorId: { in: fornecedorIds },
          ativo: true,
        },
        _min: {
          precoAPartirDe: true,
        },
      }),
      this.prisma.solicitacao.findMany({
        where: {
          perfilFornecedorId: { in: fornecedorIds },
          criadoEm: { gte: trintaDiasAtras },
        },
        select: {
          perfilFornecedorId: true,
          criadoEm: true,
          perfilFornecedor: { select: { usuarioId: true } },
          propostas: {
            orderBy: { criadoEm: 'asc' },
            take: 1,
            select: { criadoEm: true },
          },
          mensagens: {
            orderBy: { criadoEm: 'asc' },
            select: { autorId: true, criadoEm: true },
          },
        },
      }),
    ]);

    const temposPorFornecedor = new Map<string, number[]>();
    for (const s of solicitacoesRecentes) {
      const usuarioIdForn = s.perfilFornecedor.usuarioId;
      const primeiraProposta = s.propostas[0]?.criadoEm;
      const primeiraMensagem = s.mensagens.find((m) => m.autorId === usuarioIdForn)?.criadoEm;

      let dataResposta: Date | null = null;
      if (primeiraProposta && primeiraMensagem) {
        dataResposta = primeiraProposta < primeiraMensagem ? primeiraProposta : primeiraMensagem;
      } else {
        dataResposta = primeiraProposta ?? primeiraMensagem ?? null;
      }

      if (dataResposta) {
        const deltaMs = dataResposta.getTime() - s.criadoEm.getTime();
        const lista = temposPorFornecedor.get(s.perfilFornecedorId) ?? [];
        lista.push(Math.max(0, deltaMs));
        temposPorFornecedor.set(s.perfilFornecedorId, lista);
      }
    }

    const respondeRapidoMap = new Map<string, boolean>();
    const LIMITE_2_HORAS_MS = 2 * 60 * 60 * 1000;

    for (const id of fornecedorIds) {
      const tempos = temposPorFornecedor.get(id);
      if (!tempos || tempos.length === 0) {
        respondeRapidoMap.set(id, false);
        continue;
      }
      tempos.sort((a, b) => a - b);
      const meio = Math.floor(tempos.length / 2);
      const mediana =
        tempos.length % 2 !== 0
          ? tempos[meio]
          : (tempos[meio - 1] + tempos[meio]) / 2;

      respondeRapidoMap.set(id, mediana < LIMITE_2_HORAS_MS);
    }

    const favoritosSet = new Set(favoritos.map((fav) => fav.perfilFornecedorId));

    const cancelamentosMap = new Map<string, number>(
      cancelamentos.map((c) => [c.perfilFornecedorId, c._count._all]),
    );

    const menoresPrecosMap = new Map<string, number>();
    for (const p of menoresPrecos) {
      if (p._min.precoAPartirDe !== null) {
        menoresPrecosMap.set(p.perfilFornecedorId, Number(p._min.precoAPartirDe));
      }
    }

    const notasMap = new Map<string, number[]>();
    for (const a of avaliacoes) {
      const fid = a.contratacao.perfilFornecedorId;
      const notas = notasMap.get(fid) ?? [];
      notas.push(Number(a.nota));
      notasMap.set(fid, notas);
    }

    const fotosMap = new Map<string, FotoPortfolioPublica[]>();
    for (const foto of fotos) {
      const lista = fotosMap.get(foto.perfilFornecedorId) ?? [];
      if (lista.length < 3) {
        lista.push({
          id: foto.id,
          url: `/arquivos/portfolio/${foto.arquivo}`,
          urlMiniatura: `/arquivos/portfolio/${foto.miniatura}`,
          largura: foto.largura,
          altura: foto.altura,
          descricaoAlt: foto.descricaoAlt!,
          tipoEvento: foto.tipoEvento,
        });
        fotosMap.set(foto.perfilFornecedorId, lista);
      }
    }

    return fornecedores.map((f) => {
      const notas = notasMap.get(f.id) ?? [];
      const totalAvaliacoes = notas.length;
      const notaMedia =
        totalAvaliacoes > 0
          ? Number((notas.reduce((acc, curr) => acc + curr, 0) / totalAvaliacoes).toFixed(1))
          : null;
      const cancelamentosPeloFornecedor = cancelamentosMap.get(f.id) ?? 0;
      const fotosDoFornecedor = fotosMap.get(f.id) ?? [];

      return {
        ...f,
        cancelamentosPeloFornecedor,
        notaMedia,
        totalAvaliacoes,
        precoAPartirDe: menoresPrecosMap.get(f.id) ?? null,
        respondeRapido: respondeRapidoMap.get(f.id) ?? false,
        fotos: fotosDoFornecedor,
        favorito: favoritosSet.has(f.id),
      };
    });
  }

  async contarMarketplace(filtros: FiltrosMarketplace): Promise<number> {
    if (!filtros.bairroId && !filtros.municipioId) {
      return this.prisma.perfilFornecedor.count({
        where: await this.montarWhereMarketplace(filtros),
      });
    }

    let latOrigem: number;
    let lonOrigem: number;

    if (filtros.bairroId) {
      const bairroOrigem = await this.prisma.bairro.findUnique({
        where: { id: filtros.bairroId },
      });

      if (!bairroOrigem) {
        return 0;
      }

      latOrigem = Number(bairroOrigem.latitude);
      lonOrigem = Number(bairroOrigem.longitude);
    } else if (filtros.municipioId) {
      const municipioOrigem = await this.prisma.municipio.findUnique({
        where: { codigoIbge: filtros.municipioId },
      });

      if (!municipioOrigem) {
        return 0;
      }

      latOrigem = Number(municipioOrigem.latitude);
      lonOrigem = Number(municipioOrigem.longitude);
    } else {
      return 0;
    }

    const condicoes: Prisma.Sql[] = [
      Prisma.sql`pf.status_aprovacao = 'APROVADO'::"StatusAprovacaoFornecedor"`,
      Prisma.sql`u.bloqueado_em IS NULL`,
      Prisma.sql`(
        6371 * 2 * ASIN(SQRT(
          POWER(SIN(RADIANS(COALESCE(b.latitude, m.latitude) - ${latOrigem}) / 2), 2) +
          COS(RADIANS(${latOrigem})) * COS(RADIANS(COALESCE(b.latitude, m.latitude))) *
          POWER(SIN(RADIANS(COALESCE(b.longitude, m.longitude) - ${lonOrigem}) / 2), 2)
        ))
      ) <= pf.raio_atendimento_km`,
    ];

    if (filtros.uf) {
      condicoes.push(Prisma.sql`pf.uf = ${filtros.uf}`);
    }
    if (filtros.cidade) {
      condicoes.push(Prisma.sql`pf.cidade ILIKE ${'%' + filtros.cidade + '%'}`);
    }
    if (filtros.busca) {
      condicoes.push(Prisma.sql`pf.nome_comercial ILIKE ${'%' + filtros.busca + '%'}`);
    }
    if (filtros.categoria) {
      condicoes.push(Prisma.sql`EXISTS (
        SELECT 1 FROM "servicos" s
        WHERE s.perfil_fornecedor_id = pf.id
          AND s.categoria = ${filtros.categoria}::"CategoriaServico"
          AND s.ativo = true
      )`);
    }

    if (filtros.data) {
      const dataFiltro = new Date(filtros.data);
      const dataInicioDia = new Date(
        Date.UTC(
          dataFiltro.getUTCFullYear(),
          dataFiltro.getUTCMonth(),
          dataFiltro.getUTCDate(),
          0,
          0,
          0,
          0,
        ),
      );
      const dataFimDia = new Date(
        Date.UTC(
          dataFiltro.getUTCFullYear(),
          dataFiltro.getUTCMonth(),
          dataFiltro.getUTCDate(),
          23,
          59,
          59,
          999,
        ),
      );
      condicoes.push(Prisma.sql`NOT EXISTS (
        SELECT 1 FROM "bloqueios_agenda" ba
        WHERE ba.perfil_fornecedor_id = pf.id
          AND ba.data_inicio <= ${dataFimDia}::date
          AND ba.data_fim >= ${dataInicioDia}::date
      )`);
    }

    if (filtros.precoMax !== undefined && filtros.precoMax !== null) {
      condicoes.push(Prisma.sql`EXISTS (
        SELECT 1 FROM "pacotes" pac
        WHERE pac.perfil_fornecedor_id = pf.id
          AND pac.ativo = true
          AND pac.preco_a_partir_de <= ${filtros.precoMax}
      )`);
    }

    const whereClause = Prisma.join(condicoes, ' AND ');

    const resultado = await this.prisma.$queryRaw<Array<{ total: number }>>(Prisma.sql`
      SELECT COUNT(*)::INTEGER AS total
      FROM "perfis_fornecedor" pf
      INNER JOIN "municipios" m ON pf.municipio_id = m.codigo_ibge
      LEFT JOIN "bairros" b ON pf.bairro_id = b.id
      INNER JOIN "usuarios" u ON pf.usuario_id = u.id
      WHERE ${whereClause};
    `);

    return resultado[0]?.total ?? 0;
  }

  async buscarPublicoPorId(id: string, usuarioId?: string): Promise<FornecedorPublico | null> {
    const fornecedor = await this.prisma.perfilFornecedor.findFirst({
      where: {
        id,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        usuario: { bloqueadoEm: null },
      },
      select: SELECAO_PUBLICA,
    });

    if (!fornecedor) {
      return null;
    }

    const [cancelamentosCount, cancelamentosAgora, avaliacoesAgg, avaliacoesAgora, favorito, menorPacote, solicitacoesRecentes] = await Promise.all([
      this.prisma.contratacao.count({
        where: {
          perfilFornecedorId: id,
          status: StatusContratacao.CANCELADA,
          canceladoPor: PapelCancelamento.FORNECEDOR,
        },
      }),
      this.prisma.pedidoAgora?.count
        ? this.prisma.pedidoAgora.count({
            where: {
              perfilFornecedorId: id,
              canceladoPor: PapelCancelamentoAgora.FORNECEDOR,
              cancelamentoEmCimaDaHora: true,
              atualizadoEm: { gte: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000) },
            },
          })
        : Promise.resolve(0),
      this.prisma.avaliacao.aggregate({
        where: {
          contratacao: { perfilFornecedorId: id },
          autor: PapelAvaliacao.ORGANIZADOR,
          ocultadaEm: null,
        },
        _avg: { nota: true },
        _count: { nota: true },
      }),
      this.prisma.avaliacaoAgora?.findMany
        ? this.prisma.avaliacaoAgora.findMany({
            where: {
              pedido: { perfilFornecedorId: id },
              autorPapel: PerfilUsuario.ORGANIZADOR,
              revelada: true,
            },
            select: { nota: true },
          })
        : Promise.resolve([]),
      usuarioId
        ? this.prisma.favorito.findFirst({
            where: {
              organizadorId: usuarioId,
              perfilFornecedorId: id,
            },
            select: { id: true },
          })
        : Promise.resolve(null),
      this.prisma.pacote.aggregate({
        where: {
          perfilFornecedorId: id,
          ativo: true,
        },
        _min: { precoAPartirDe: true },
      }),
      this.prisma.solicitacao.findMany({
        where: {
          perfilFornecedorId: id,
          criadoEm: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        },
        select: {
          criadoEm: true,
          perfilFornecedor: { select: { usuarioId: true } },
          propostas: {
            orderBy: { criadoEm: 'asc' },
            take: 1,
            select: { criadoEm: true },
          },
          mensagens: {
            orderBy: { criadoEm: 'asc' },
            select: { autorId: true, criadoEm: true },
          },
        },
      }),
    ]);

    const temposRespostaMs: number[] = [];
    for (const s of solicitacoesRecentes) {
      const usuarioIdForn = s.perfilFornecedor.usuarioId;
      const primeiraProposta = s.propostas[0]?.criadoEm;
      const primeiraMensagem = s.mensagens.find((m) => m.autorId === usuarioIdForn)?.criadoEm;

      let dataResposta: Date | null = null;
      if (primeiraProposta && primeiraMensagem) {
        dataResposta = primeiraProposta < primeiraMensagem ? primeiraProposta : primeiraMensagem;
      } else {
        dataResposta = primeiraProposta ?? primeiraMensagem ?? null;
      }

      if (dataResposta) {
        temposRespostaMs.push(Math.max(0, dataResposta.getTime() - s.criadoEm.getTime()));
      }
    }

    let respondeRapido = false;
    if (temposRespostaMs.length > 0) {
      temposRespostaMs.sort((a, b) => a - b);
      const meio = Math.floor(temposRespostaMs.length / 2);
      const mediana =
        temposRespostaMs.length % 2 !== 0
          ? temposRespostaMs[meio]
          : (temposRespostaMs[meio - 1] + temposRespostaMs[meio]) / 2;
      respondeRapido = mediana < 2 * 60 * 60 * 1000;
    }

    const notasContratacao = avaliacoesAgg._count.nota > 0 && avaliacoesAgg._avg.nota !== null
      ? [Number(avaliacoesAgg._avg.nota)] // Usamos as contagens
      : [];
    const notasAgora = avaliacoesAgora.map((a) => a.nota);
    const totalContratacao = avaliacoesAgg._count.nota;
    const totalAgora = notasAgora.length;
    const totalAvaliacoes = totalContratacao + totalAgora;

    let notaMedia: number | null = null;
    if (totalAvaliacoes > 0) {
      const somaContratacao = (avaliacoesAgg._avg.nota ? Number(avaliacoesAgg._avg.nota) : 0) * totalContratacao;
      const somaAgora = notasAgora.reduce((sum, n) => sum + n, 0);
      notaMedia = Number(((somaContratacao + somaAgora) / totalAvaliacoes).toFixed(1));
    }

    const cancelamentosTotal = cancelamentosCount + cancelamentosAgora;
    const superFornecedor =
      notaMedia !== null &&
      notaMedia >= 4.8 &&
      totalAvaliacoes >= 10 &&
      cancelamentosTotal === 0;

    const selos: string[] = [];
    if (respondeRapido) selos.push('RESPONDE_RAPIDO');
    if (superFornecedor) selos.push('SUPER_FORNECEDOR');

    const precoAPartirDe = menorPacote._min.precoAPartirDe
      ? Number(menorPacote._min.precoAPartirDe)
      : null;

    return {
      id: fornecedor.id,
      nomeComercial: fornecedor.nomeComercial,
      descricao: fornecedor.descricao,
      cidade: fornecedor.cidade,
      uf: fornecedor.uf,
      bairro: fornecedor.bairro?.nome ?? null,
      bairroId: fornecedor.bairroId ?? null,
      raioAtendimentoKm: fornecedor.raioAtendimentoKm,
      municipioId: fornecedor.municipioId,
      latitude: Number(fornecedor.bairro?.latitude ?? fornecedor.municipio.latitude),
      longitude: Number(fornecedor.bairro?.longitude ?? fornecedor.municipio.longitude),
      distanciaKm: null,
      verificado: fornecedor.verificado,
      respondeRapido,
      superFornecedor,
      selos,
      logoUrl: fornecedor.logoUrl,
      capaUrl: fornecedor.capaUrl,
      favorito: Boolean(favorito),
      servicos: fornecedor.servicos,
      cancelamentosPeloFornecedor: cancelamentosCount,
      cancelamentosEmCimaDaHora: cancelamentosTotal,
      notaMedia,
      totalAvaliacoes,
      precoAPartirDe,
    };
  }

  listarAdmin(status: StatusAprovacaoFornecedor, skip: number, take: number): Promise<PerfilFornecedor[]> {
    return this.prisma.perfilFornecedor.findMany({
      where: { statusAprovacao: status },
      orderBy: { criadoEm: 'desc' },
      skip,
      take,
    });
  }

  contarAdmin(status: StatusAprovacaoFornecedor): Promise<number> {
    return this.prisma.perfilFornecedor.count({
      where: { statusAprovacao: status },
    });
  }

  async listarVitrines(): Promise<VitrinePublicaItem[]> {
    const vitrines = await this.prisma.$queryRaw<Array<{
      uf: string;
      cidade: string;
      categoria: string;
      bairro: string | null;
      totalFornecedores: number;
    }>>(Prisma.sql`
      SELECT
        pf.uf,
        pf.cidade,
        s.categoria::text AS categoria,
        b.nome AS bairro,
        COUNT(DISTINCT pf.id)::INTEGER AS "totalFornecedores"
      FROM "perfis_fornecedor" pf
      INNER JOIN "usuarios" u ON pf.usuario_id = u.id
      INNER JOIN "servicos" s ON s.perfil_fornecedor_id = pf.id AND s.ativo = true
      LEFT JOIN "bairros" b ON pf.bairro_id = b.id
      WHERE pf.status_aprovacao = 'APROVADO'
        AND u.bloqueado_em IS NULL
      GROUP BY pf.uf, pf.cidade, s.categoria, b.nome
      ORDER BY pf.uf ASC, pf.cidade ASC, s.categoria ASC, b.nome ASC NULLS FIRST
    `);

    return vitrines.map((v) => ({
      uf: v.uf,
      cidade: v.cidade,
      categoria: v.categoria,
      bairro: v.bairro,
      totalFornecedores: Number(v.totalFornecedores),
    }));
  }

  async listarAvaliacoesPublicas(
    perfilFornecedorId: string,
    skip: number,
    take: number,
  ): Promise<AvaliacaoPublicaItem[]> {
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

    return registros.map((r) => {
      const nomeCompleto = r.contratacao.evento.organizador.nome;
      const partes = (nomeCompleto || '').trim().split(/\s+/).filter(Boolean);
      const primeiroNome = partes[0] || 'Anônimo';
      const ultimoNome = partes.length > 1 ? partes[partes.length - 1] : '';
      const nomeAbreviado = ultimoNome
        ? `${primeiroNome} ${ultimoNome[0].toUpperCase()}.`
        : primeiroNome;

      return {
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
        autorNome: nomeAbreviado,
        organizador: {
          primeiroNome: nomeAbreviado,
          nomeAbreviado,
          fotoUrl: r.contratacao.evento.organizador.fotoUrl,
        },
      };
    });
  }

  async contarAvaliacoesPublicas(perfilFornecedorId: string): Promise<number> {
    return this.prisma.avaliacao.count({
      where: {
        contratacao: { perfilFornecedorId },
        autor: PapelAvaliacao.ORGANIZADOR,
        revelada: true,
        ocultadaEm: null,
      },
    });
  }
}

export interface VitrinePublicaItem {
  uf: string;
  cidade: string;
  categoria: string;
  bairro: string | null;
  totalFornecedores: number;
}

export interface AvaliacaoPublicaItem {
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
  autorNome: string;
  organizador: {
    primeiroNome: string;
    nomeAbreviado: string;
    fotoUrl: string | null;
  };
}
