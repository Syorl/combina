import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PapelAvaliacao,
  StatusAprovacaoFornecedor,
  type Favorito,
} from '../../../generated/prisma/client';
import type { RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { CriarFavoritoDto } from '../dto/criar-favorito.dto';
import { FiltroFavoritosDto } from '../dto/filtro-favoritos.dto';
import { FavoritosRepository } from '../repository/favoritos.repository';

export interface ItemFavoritoResposta {
  id: string;
  eventoId: string | null;
  criadoEm: Date;
  fornecedor: {
    id: string;
    nomeComercial: string;
    descricao: string;
    cidade: string;
    uf: string;
    bairro: string | null;
    disponivelHoje: boolean;
    statusAprovacao: string;
    fotoUrl: string | null;
    notaMedia: number | null;
    totalAvaliacoes: number;
    categoria: string | null;
    precoMinimo: number | null;
  };
  evento?: {
    id: string;
    nome: string;
  } | null;
}

@Injectable()
export class FavoritosService {
  constructor(
    private readonly favoritosRepo: FavoritosRepository,
    private readonly prisma: PrismaService,
  ) {}

  private async resolverPerfilFornecedor(fornecedorId: string) {
    const perfil = await this.prisma.perfilFornecedor.findFirst({
      where: {
        OR: [{ id: fornecedorId }, { usuarioId: fornecedorId }],
      },
    });

    if (!perfil) {
      throw new NotFoundException('Fornecedor não encontrado.');
    }

    if (perfil.statusAprovacao !== StatusAprovacaoFornecedor.APROVADO) {
      throw new BadRequestException('Apenas fornecedores aprovados podem ser favoritados.');
    }

    return perfil;
  }

  private async validarEventoDoOrganizador(eventoId: string, organizadorId: string) {
    const evento = await this.prisma.evento.findUnique({
      where: { id: eventoId },
    });

    if (!evento || evento.organizadorId !== organizadorId) {
      throw new NotFoundException('Evento não encontrado.');
    }

    return evento;
  }

  async favoritar(
    organizadorId: string,
    fornecedorId: string,
    dto?: CriarFavoritoDto,
  ): Promise<Favorito> {
    const perfil = await this.resolverPerfilFornecedor(fornecedorId);

    if (dto?.eventoId) {
      await this.validarEventoDoOrganizador(dto.eventoId, organizadorId);
    }

    const existente = await this.favoritosRepo.buscarExistente(
      organizadorId,
      perfil.id,
      dto?.eventoId,
    );

    if (existente) {
      return existente;
    }

    return this.favoritosRepo.criar({
      organizadorId,
      perfilFornecedorId: perfil.id,
      eventoId: dto?.eventoId,
    });
  }

  async desfavoritar(
    organizadorId: string,
    fornecedorId: string,
    eventoId?: string,
  ): Promise<void> {
    const perfil = await this.prisma.perfilFornecedor.findFirst({
      where: {
        OR: [{ id: fornecedorId }, { usuarioId: fornecedorId }],
      },
    });

    if (!perfil) {
      // Idempotente: se fornecedor não existir, nada a fazer
      return;
    }

    await this.favoritosRepo.remover(organizadorId, perfil.id, eventoId);
  }

  async listar(
    organizadorId: string,
    filtro: FiltroFavoritosDto,
  ): Promise<RespostaPaginada<ItemFavoritoResposta>> {
    if (filtro.eventoId) {
      await this.validarEventoDoOrganizador(filtro.eventoId, organizadorId);
    }

    const pagina = filtro.pagina ?? 1;
    const porPagina = filtro.porPagina ?? 10;
    const skip = (pagina - 1) * porPagina;

    const [itens, total] = await Promise.all([
      this.favoritosRepo.listar(organizadorId, filtro.eventoId, skip, porPagina),
      this.favoritosRepo.contar(organizadorId, filtro.eventoId),
    ]);

    const perfilIds = itens.map((i) => i.perfilFornecedor.id);

    // Buscar avaliações reveladas para calcular notas dos fornecedores
    const avaliacoes = perfilIds.length > 0
      ? await this.prisma.avaliacao.findMany({
          where: {
            contratacao: { perfilFornecedorId: { in: perfilIds } },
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
        })
      : [];

    const notasMap = new Map<string, number[]>();
    for (const a of avaliacoes) {
      const fid = a.contratacao.perfilFornecedorId;
      const notas = notasMap.get(fid) ?? [];
      notas.push(Number(a.nota));
      notasMap.set(fid, notas);
    }

    const dados: ItemFavoritoResposta[] = itens.map((item) => {
      const pf = item.perfilFornecedor;
      const notas = notasMap.get(pf.id) ?? [];
      const totalAvaliacoes = notas.length;
      const notaMedia =
        totalAvaliacoes > 0
          ? Number((notas.reduce((acc, curr) => acc + curr, 0) / totalAvaliacoes).toFixed(1))
          : null;

      const categoria = pf.servicos?.[0]?.categoria ?? null;
      const precosValidos = (pf.servicos ?? [])
        .map((s) => (s.precoBase ? Number(s.precoBase) : null))
        .filter((p): p is number => p !== null);
      const precoMinimo = precosValidos.length > 0 ? Math.min(...precosValidos) : null;

      return {
        id: item.id,
        eventoId: item.eventoId,
        criadoEm: item.criadoEm,
        fornecedor: {
          id: pf.id,
          nomeComercial: pf.nomeComercial,
          descricao: pf.descricao,
          cidade: pf.cidade,
          uf: pf.uf,
          // `bairro` é a relação (objeto): devolve só o nome, para o front não mostrar "[object Object]".
          bairro: pf.bairro?.nome ?? null,
          disponivelHoje: pf.disponivelHoje,
          statusAprovacao: pf.statusAprovacao,
          fotoUrl: pf.logoUrl,
          notaMedia,
          totalAvaliacoes,
          categoria,
          precoMinimo,
        },
        evento: item.evento
          ? {
              id: item.evento.id,
              nome: item.evento.nome,
            }
          : null,
      };
    });

    return {
      dados,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }
}
