import { Injectable } from '@nestjs/common';
import { StatusAprovacaoFornecedor, StatusMembro } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

const SELECAO_ITEM = {
  id: true,
  nota: true,
  ordem: true,
  criadoEm: true,
  foto: {
    select: {
      id: true,
      arquivo: true,
      miniatura: true,
      largura: true,
      altura: true,
      descricaoAlt: true,
      perfilFornecedor: { select: { id: true, nomeComercial: true, statusAprovacao: true } },
    },
  },
} as const;

@Injectable()
export class MoodboardRepository {
  constructor(private readonly prisma: PrismaService) {}

  buscarEvento(eventoId: string) {
    return this.prisma.evento.findUnique({ where: { id: eventoId }, select: { id: true, nome: true, organizadorId: true } });
  }

  ehMembroAtivo(eventoId: string, usuarioId: string): Promise<boolean> {
    return this.prisma.membroEvento
      .findFirst({ where: { eventoId, usuarioId, status: StatusMembro.ATIVO }, select: { id: true } })
      .then((m) => m !== null);
  }

  /** Foto pública: publicada (com descrição) no portfólio de fornecedor aprovado, a mesma regra da vitrine. */
  buscarFotoPublica(fotoId: string) {
    return this.prisma.fotoPortfolio.findFirst({
      where: { id: fotoId, descricaoAlt: { not: null }, perfilFornecedor: { statusAprovacao: StatusAprovacaoFornecedor.APROVADO } },
      select: { id: true },
    });
  }

  listarItens(eventoId: string) {
    return this.prisma.itemMoodboard.findMany({
      where: { eventoId, foto: { descricaoAlt: { not: null }, perfilFornecedor: { statusAprovacao: StatusAprovacaoFornecedor.APROVADO } } },
      orderBy: [{ ordem: 'asc' }, { criadoEm: 'asc' }],
      select: SELECAO_ITEM,
    });
  }

  contar(eventoId: string) {
    return this.prisma.itemMoodboard.count({ where: { eventoId } });
  }

  async adicionar(eventoId: string, fotoPortfolioId: string) {
    const ultima = await this.prisma.itemMoodboard.aggregate({ where: { eventoId }, _max: { ordem: true } });
    return this.prisma.itemMoodboard.upsert({
      where: { eventoId_fotoPortfolioId: { eventoId, fotoPortfolioId } },
      create: { eventoId, fotoPortfolioId, ordem: (ultima._max.ordem ?? -1) + 1 },
      update: {},
      select: SELECAO_ITEM,
    });
  }

  buscarItem(itemId: string) {
    return this.prisma.itemMoodboard.findUnique({ where: { id: itemId }, select: { id: true, eventoId: true } });
  }

  atualizarNota(itemId: string, nota: string | null) {
    return this.prisma.itemMoodboard.update({ where: { id: itemId }, data: { nota }, select: SELECAO_ITEM });
  }

  remover(itemId: string) {
    return this.prisma.itemMoodboard.delete({ where: { id: itemId } });
  }

  /** Grava a nova ordem só para os itens do próprio evento (ids de outro evento são ignorados). */
  reordenar(eventoId: string, ids: string[]) {
    return this.prisma.$transaction(ids.map((id, ordem) => this.prisma.itemMoodboard.updateMany({ where: { id, eventoId }, data: { ordem } })));
  }

  /** Fotos já salvas em moodboards dos eventos do organizador (para pintar o coração na galeria). */
  listarSalvasDoOrganizador(organizadorId: string, perfilFornecedorId?: string) {
    return this.prisma.itemMoodboard.findMany({
      where: { evento: { organizadorId }, ...(perfilFornecedorId ? { foto: { perfilFornecedorId } } : {}) },
      select: { id: true, eventoId: true, fotoPortfolioId: true },
    });
  }

  buscarSolicitacao(id: string) {
    return this.prisma.solicitacao.findUnique({
      where: { id },
      select: { id: true, eventoId: true, moodboardAnexado: true, evento: { select: { organizadorId: true } }, perfilFornecedor: { select: { usuarioId: true } } },
    });
  }
}
