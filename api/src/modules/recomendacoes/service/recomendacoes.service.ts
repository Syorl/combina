import { Injectable, NotFoundException } from '@nestjs/common';
import { CategoriaServico } from '../../../generated/prisma/client';
import {
  FornecedorResumoDb,
  RecomendacoesRepository,
} from '../repository/recomendacoes.repository';

const CATEGORIAS_COMPLEMENTARES_EVENTO: Record<CategoriaServico, CategoriaServico[]> = {
  [CategoriaServico.BUFFET]: [
    CategoriaServico.BEBIDAS,
    CategoriaServico.DECORACAO,
    CategoriaServico.MUSICA,
  ],
  [CategoriaServico.BEBIDAS]: [
    CategoriaServico.BUFFET,
    CategoriaServico.MUSICA,
    CategoriaServico.DECORACAO,
  ],
  [CategoriaServico.ESPACO]: [
    CategoriaServico.BUFFET,
    CategoriaServico.DECORACAO,
    CategoriaServico.FOTOGRAFIA,
  ],
  [CategoriaServico.DECORACAO]: [
    CategoriaServico.BUFFET,
    CategoriaServico.FOTOGRAFIA,
    CategoriaServico.BEBIDAS,
  ],
  [CategoriaServico.FOTOGRAFIA]: [
    CategoriaServico.VIDEO,
    CategoriaServico.DECORACAO,
    CategoriaServico.MUSICA,
  ],
  [CategoriaServico.VIDEO]: [
    CategoriaServico.FOTOGRAFIA,
    CategoriaServico.MUSICA,
    CategoriaServico.CERIMONIAL,
  ],
  [CategoriaServico.MUSICA]: [
    CategoriaServico.BUFFET,
    CategoriaServico.BEBIDAS,
    CategoriaServico.FOTOGRAFIA,
  ],
  [CategoriaServico.CERIMONIAL]: [
    CategoriaServico.DECORACAO,
    CategoriaServico.FOTOGRAFIA,
    CategoriaServico.MUSICA,
  ],
  [CategoriaServico.OUTROS]: [
    CategoriaServico.BUFFET,
    CategoriaServico.BEBIDAS,
    CategoriaServico.DECORACAO,
  ],
};

const CATEGORIAS_COMPLEMENTARES_AGORA: Record<string, string[]> = {
  COMIDA: ['GELO_CARVAO', 'BEBIDA', 'DOCES_BOLO'],
  BEBIDA: ['GELO_CARVAO', 'COMIDA', 'DOCES_BOLO'],
  GELO_CARVAO: ['BEBIDA', 'COMIDA'],
  DOCES_BOLO: ['BEBIDA', 'COMIDA'],
  SOM_LUZ: ['BEBIDA', 'COMIDA'],
  RESERVA_BAR: ['BEBIDA', 'COMIDA'],
  UTILIDADES: ['GELO_CARVAO', 'BEBIDA'],
  OUTROS: ['GELO_CARVAO', 'BEBIDA', 'COMIDA'],
};

interface CacheItem<T> {
  expiraEm: number;
  dados: T;
}

@Injectable()
export class RecomendacoesService {
  private cache = new Map<string, CacheItem<any>>();
  private readonly TTL_PADRAO_MS = 10 * 60 * 1000; // 10 minutos
  static readonly MAX_ENTRADAS_CACHE = 500;

  constructor(private readonly repository: RecomendacoesRepository) {}

  private obterDoCache<T>(chave: string): T | null {
    const item = this.cache.get(chave);
    if (!item) return null;
    if (Date.now() > item.expiraEm) {
      this.cache.delete(chave);
      return null;
    }
    return item.dados as T;
  }

  private salvarNoCache<T>(chave: string, dados: T, ttlMs: number = this.TTL_PADRAO_MS): void {
    const agora = Date.now();
    if (this.cache.size >= RecomendacoesService.MAX_ENTRADAS_CACHE && !this.cache.has(chave)) {
      for (const [k, v] of this.cache) {
        if (agora > v.expiraEm) this.cache.delete(k);
      }
      while (this.cache.size >= RecomendacoesService.MAX_ENTRADAS_CACHE) {
        const maisAntiga = this.cache.keys().next().value;
        if (maisAntiga === undefined) break;
        this.cache.delete(maisAntiga);
      }
    }
    this.cache.set(chave, {
      expiraEm: agora + ttlMs,
      dados,
    });
  }

  async quemContratouTambemContratou(fornecedorId: string) {
    const chaveCache = `quem-contratou:${fornecedorId}`;
    const emCache = this.obterDoCache(chaveCache);
    if (emCache) return emCache;

    const fornecedor = await this.repository.buscarPerfilPorId(fornecedorId);
    if (!fornecedor || fornecedor.statusAprovacao !== 'APROVADO') {
      throw new NotFoundException('Fornecedor não encontrado ou não está aprovado.');
    }

    const dataLimite = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);

    const coocorrenciasContratacao = await this.repository.buscarCoocorrenciasContratacao(
      fornecedorId,
      dataLimite,
    );

    const coocorrenciasAgora = await this.repository.buscarCoocorrenciasAgora(
      fornecedorId,
      dataLimite,
    );

    const pontuacao = new Map<string, number>();
    for (const c of coocorrenciasContratacao) {
      pontuacao.set(c.perfilFornecedorId, (pontuacao.get(c.perfilFornecedorId) ?? 0) + c.totalEventosJuntos * 3);
    }
    for (const a of coocorrenciasAgora) {
      pontuacao.set(a.perfilFornecedorId, (pontuacao.get(a.perfilFornecedorId) ?? 0) + a.totalPedidosJuntos * 2);
    }

    const ordenados = Array.from(pontuacao.entries()).sort((a, b) => b[1] - a[1]);
    const topIds = ordenados.slice(0, 4).map(([id]) => id);

    let fornecedoresRecomendados: FornecedorResumoDb[] = [];
    if (topIds.length > 0) {
      fornecedoresRecomendados = await this.repository.buscarFornecedoresPorIds(topIds);
    }

    const categoriasBase = fornecedor.servicos.map((s: any) => s.categoria);
    const categoriasComplementares = new Set<CategoriaServico>();

    for (const cat of categoriasBase) {
      const complementares = CATEGORIAS_COMPLEMENTARES_EVENTO[cat as CategoriaServico] ?? [];
      for (const comp of complementares) {
        if (!categoriasBase.includes(comp)) {
          categoriasComplementares.add(comp);
        }
      }
    }

    if (categoriasComplementares.size === 0) {
      categoriasComplementares.add(CategoriaServico.BEBIDAS);
      categoriasComplementares.add(CategoriaServico.DECORACAO);
      categoriasComplementares.add(CategoriaServico.MUSICA);
    }

    if (fornecedoresRecomendados.length < 4) {
      const faltam = 4 - fornecedoresRecomendados.length;
      const idsJaPresentes = new Set([fornecedorId, ...fornecedoresRecomendados.map((f) => f.id)]);

      const complementaresDb = await this.repository.buscarFornecedoresPorCategorias(
        Array.from(categoriasComplementares),
        {
          municipioId: fornecedor.municipioId,
          bairroId: fornecedor.bairroId ?? undefined,
          excluirId: fornecedorId,
          limite: faltam + 2,
        },
      );

      for (const comp of complementaresDb) {
        if (!idsJaPresentes.has(comp.id)) {
          fornecedoresRecomendados.push(comp);
          idsJaPresentes.add(comp.id);
          if (fornecedoresRecomendados.length >= 4) break;
        }
      }
    }

    const resultado = {
      fornecedorBase: {
        id: fornecedor.id,
        nomeComercial: fornecedor.nomeComercial,
        cidade: fornecedor.cidade,
        uf: fornecedor.uf,
      },
      fornecedoresRecomendados,
      categoriasRecomendadas: Array.from(categoriasComplementares),
    };

    this.salvarNoCache(chaveCache, resultado);
    return resultado;
  }

  async recomendarParaEvento(
    eventoId: string,
    usuario: { id: string; perfil: string },
  ) {
    // Checagem de acesso antes do cache: o cache é por evento, nunca pode responder a quem não tem acesso.
    const podeVer =
      usuario.perfil === 'ADMIN' ||
      (await this.repository.usuarioAcessaEvento(eventoId, usuario.id));
    if (!podeVer) {
      throw new NotFoundException('Evento não encontrado.');
    }

    const chaveCache = `evento-rec:${eventoId}`;
    const emCache = this.obterDoCache(chaveCache);
    if (emCache) return emCache;

    const evento = await this.repository.buscarEventoComCategorias(eventoId);
    if (!evento) {
      throw new NotFoundException('Evento não encontrado.');
    }

    const categoriasPresentes = new Set<CategoriaServico>();
    for (const c of evento.contratacoes) {
      for (const s of (c.perfilFornecedor as any).servicos) {
        categoriasPresentes.add(s.categoria);
      }
    }
    for (const s of evento.solicitacoes) {
      if (s.servico?.categoria) {
        categoriasPresentes.add(s.servico.categoria as CategoriaServico);
      }
    }

    const categoriasEssenciais: CategoriaServico[] = [
      CategoriaServico.BUFFET,
      CategoriaServico.BEBIDAS,
      CategoriaServico.DECORACAO,
      CategoriaServico.MUSICA,
      CategoriaServico.FOTOGRAFIA,
    ];

    const categoriasFaltando = categoriasEssenciais.filter((c) => !categoriasPresentes.has(c));

    const fornecedoresSugeridos = await this.repository.buscarFornecedoresPorCategorias(
      categoriasFaltando.length > 0 ? categoriasFaltando : categoriasEssenciais,
      {
        municipioId: evento.municipioId ?? undefined,
        bairroId: evento.bairroId ?? undefined,
        limite: 6,
      },
    );

    const nomesCategoriasFormatados: Record<string, string> = {
      [CategoriaServico.BUFFET]: 'Buffet',
      [CategoriaServico.BEBIDAS]: 'Bebidas',
      [CategoriaServico.DECORACAO]: 'Decoração',
      [CategoriaServico.MUSICA]: 'Música / DJ',
      [CategoriaServico.FOTOGRAFIA]: 'Fotografia',
      [CategoriaServico.VIDEO]: 'Vídeo',
      [CategoriaServico.ESPACO]: 'Espaço',
      [CategoriaServico.CERIMONIAL]: 'Cerimonial',
      [CategoriaServico.OUTROS]: 'Outros serviços',
    };

    const nomesFaltando = categoriasFaltando.map((c) => nomesCategoriasFormatados[c] ?? c);
    const mensagem =
      nomesFaltando.length > 0
        ? `Complete seu evento: falta ${nomesFaltando.slice(0, 3).join(' e ')}`
        : 'Seu evento já tem as principais categorias cobertas!';

    const resultado = {
      eventoId: evento.id,
      nomeEvento: evento.nome,
      cidade: evento.cidade,
      uf: evento.uf,
      categoriasContratadas: Array.from(categoriasPresentes),
      categoriasFaltando,
      mensagem,
      fornecedoresSugeridos,
    };

    this.salvarNoCache(chaveCache, resultado);
    return resultado;
  }

  async recomendarComplementosAgora(filtros: {
    categoria?: string;
    fornecedorId?: string;
    bairroId?: string;
  }) {
    const catUpper = filtros.categoria?.toUpperCase() ?? 'COMIDA';
    const chaveCache = `agora-comp:${catUpper}:${filtros.fornecedorId ?? ''}:${filtros.bairroId ?? ''}`;
    const emCache = this.obterDoCache(chaveCache);
    if (emCache) return emCache;

    const categoriasComplementares =
      CATEGORIAS_COMPLEMENTARES_AGORA[catUpper] ?? ['GELO_CARVAO', 'BEBIDA'];

    const itensDb = await this.repository.buscarItensAgoraPorCategorias(
      categoriasComplementares,
      filtros.bairroId,
      6,
    );

    const itens = itensDb.map((item: any) => ({
      id: item.id,
      nome: item.nome,
      preco: Number(item.preco).toFixed(2),
      categoria: item.categoria,
      fornecedorId: item.perfilFornecedor.id,
      fornecedorNome: item.perfilFornecedor.nomeComercial,
      bairroNome: item.perfilFornecedor.bairro?.nome ?? null,
    }));

    const titulo =
      catUpper === 'COMIDA'
        ? 'Que tal bebidas ou gelo para acompanhar?'
        : 'Que tal um complemento rápido?';

    const resultado = {
      categoriaBase: catUpper,
      categoriasComplementares,
      titulo,
      itens,
    };

    this.salvarNoCache(chaveCache, resultado);
    return resultado;
  }

  async obterPecaDeNovo(usuarioId: string) {
    const dataLimite = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);
    const fornecedorIds = await this.repository.buscarHistoricoFornecedoresOrganizador(
      usuarioId,
      dataLimite,
    );

    if (fornecedorIds.length === 0) return [];
    return this.repository.buscarFornecedoresPorIds(fornecedorIds.slice(0, 8));
  }

  async obterFavoritosPerto(usuarioId: string) {
    return this.repository.buscarFavoritosOrganizador(usuarioId);
  }
}
