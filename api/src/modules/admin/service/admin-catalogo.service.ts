import { Injectable } from '@nestjs/common';
import { AcaoAuditoria, CategoriaServico } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import { AtualizarCategoriasDto, AtualizarDestaquesHomeDto } from '../dto/admin-catalogo.dto';

export interface CategoriaCatalogoItem {
  categoria: CategoriaServico;
  ativa: boolean;
  ordem: number;
  icone: string | null;
  nomeExibicao: string | null;
}

@Injectable()
export class AdminCatalogoService {
  private cacheCategoriasInativas: { categorias: CategoriaServico[]; expiraEm: number } | null = null;
  private readonly ttlMs = 30 * 1000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async obterCategorias(): Promise<CategoriaCatalogoItem[]> {
    const registradas = await this.prisma.categoriaCatalogo.findMany({
      orderBy: { ordem: 'asc' },
    });

    const mapa = new Map(registradas.map((c) => [c.categoria, c]));
    const todasCategorias = Object.values(CategoriaServico);

    return todasCategorias.map((cat, index) => {
      const reg = mapa.get(cat);
      return {
        categoria: cat,
        ativa: reg ? reg.ativa : true,
        ordem: reg ? reg.ordem : index,
        icone: reg ? reg.icone : null,
        nomeExibicao: reg ? reg.nomeExibicao : null,
      };
    }).sort((a, b) => a.ordem - b.ordem);
  }

  async atualizarCategorias(dto: AtualizarCategoriasDto, adminId?: string): Promise<CategoriaCatalogoItem[]> {
    const operacoes = dto.categorias.map((item) => {
      return this.prisma.categoriaCatalogo.upsert({
        where: { categoria: item.categoria },
        update: {
          ativa: item.ativa,
          ...(item.ordem !== undefined && { ordem: item.ordem }),
          ...(item.icone !== undefined && { icone: item.icone }),
          ...(item.nomeExibicao !== undefined && { nomeExibicao: item.nomeExibicao }),
        },
        create: {
          categoria: item.categoria,
          ativa: item.ativa,
          ordem: item.ordem ?? 0,
          icone: item.icone ?? null,
          nomeExibicao: item.nomeExibicao ?? null,
        },
      });
    });

    await this.prisma.$transaction(operacoes);
    this.cacheCategoriasInativas = null;

    await this.auditoria.registrar({
      acao: AcaoAuditoria.ADMIN_CATALOGO_ALTERADO,
      atorId: adminId,
      alvoTipo: 'catalogo_categorias',
      detalhes: {
        categoriasAlteradas: dto.categorias,
      },
    });

    return this.obterCategorias();
  }

  async obterCategoriasInativas(): Promise<CategoriaServico[]> {
    const agora = Date.now();
    if (this.cacheCategoriasInativas && this.cacheCategoriasInativas.expiraEm > agora) {
      return this.cacheCategoriasInativas.categorias;
    }

    const inativas = await this.prisma.categoriaCatalogo.findMany({
      where: { ativa: false },
      select: { categoria: true },
    });

    const lista = inativas.map((c) => c.categoria);
    this.cacheCategoriasInativas = {
      categorias: lista,
      expiraEm: agora + this.ttlMs,
    };

    return lista;
  }

  async obterDestaques() {
    return this.prisma.destaqueHome.findMany({
      include: {
        perfilFornecedor: {
          select: {
            id: true,
            nomeComercial: true,
            cidade: true,
            uf: true,
            logoUrl: true,
            capaUrl: true,
            statusAprovacao: true,
          },
        },
      },
      orderBy: { ordem: 'asc' },
    });
  }

  async atualizarDestaques(dto: AtualizarDestaquesHomeDto, adminId?: string) {
    await this.prisma.$transaction(async (tx) => {
      await tx.destaqueHome.deleteMany();
      if (dto.destaques && dto.destaques.length > 0) {
        await tx.destaqueHome.createMany({
          data: dto.destaques.map((item, index) => ({
            perfilFornecedorId: item.perfilFornecedorId,
            ordem: item.ordem ?? index,
            ativo: item.ativo ?? true,
            validoAte: item.validoAte ? new Date(item.validoAte) : null,
          })),
        });
      }
    });

    await this.auditoria.registrar({
      acao: AcaoAuditoria.ADMIN_CATALOGO_ALTERADO,
      atorId: adminId,
      alvoTipo: 'catalogo_destaques',
      detalhes: {
        totalDestaques: dto.destaques.length,
      },
    });

    return this.obterDestaques();
  }

  limparCache(): void {
    this.cacheCategoriasInativas = null;
  }
}
