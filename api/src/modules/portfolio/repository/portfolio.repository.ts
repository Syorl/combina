import { Injectable } from '@nestjs/common';
import { Prisma, StatusAprovacaoFornecedor, type FotoPortfolio } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export const LIMITE_FOTOS = 30;

@Injectable()
export class PortfolioRepository {
  constructor(private readonly prisma: PrismaService) {}

  buscarPerfilPorUsuario(usuarioId: string) {
    return this.prisma.perfilFornecedor.findUnique({ where: { usuarioId }, select: { id: true, statusAprovacao: true } });
  }

  listarDoPerfil(perfilId: string): Promise<FotoPortfolio[]> {
    return this.prisma.fotoPortfolio.findMany({ where: { perfilFornecedorId: perfilId }, orderBy: [{ ordem: 'asc' }, { criadoEm: 'asc' }] });
  }

  contar(perfilId: string): Promise<number> {
    return this.prisma.fotoPortfolio.count({ where: { perfilFornecedorId: perfilId } });
  }

  async proximaOrdem(perfilId: string): Promise<number> {
    const r = await this.prisma.fotoPortfolio.aggregate({ where: { perfilFornecedorId: perfilId }, _max: { ordem: true } });
    return (r._max.ordem ?? -1) + 1;
  }

  criar(dados: Prisma.FotoPortfolioUncheckedCreateInput): Promise<FotoPortfolio> {
    return this.prisma.fotoPortfolio.create({ data: dados });
  }

  buscarDoPerfil(id: string, perfilId: string): Promise<FotoPortfolio | null> {
    return this.prisma.fotoPortfolio.findFirst({ where: { id, perfilFornecedorId: perfilId } });
  }

  atualizar(id: string, dados: Prisma.FotoPortfolioUpdateInput): Promise<FotoPortfolio> {
    return this.prisma.fotoPortfolio.update({ where: { id }, data: dados });
  }

  excluir(id: string): Promise<FotoPortfolio> {
    return this.prisma.fotoPortfolio.delete({ where: { id } });
  }

  async definirOrdem(perfilId: string, ids: string[]): Promise<void> {
    await this.prisma.$transaction(
      ids.map((id, indice) => this.prisma.fotoPortfolio.updateMany({ where: { id, perfilFornecedorId: perfilId }, data: { ordem: indice } })),
    );
  }

  /** Foto pelo nome do arquivo (principal ou miniatura), com o necessário para decidir se é pública. */
  buscarPorArquivo(nome: string) {
    return this.prisma.fotoPortfolio.findFirst({
      where: { OR: [{ arquivo: nome }, { miniatura: nome }] },
      select: {
        descricaoAlt: true,
        perfilFornecedor: { select: { usuarioId: true, statusAprovacao: true, usuario: { select: { bloqueadoEm: true } } } },
      },
    });
  }

  /** Só o que a loja pública mostra: perfil aprovado (já garantido pelo chamador) e foto com descrição. */
  listarPublicas(perfilId: string) {
    return this.prisma.fotoPortfolio.findMany({
      where: { perfilFornecedorId: perfilId, descricaoAlt: { not: null }, NOT: { descricaoAlt: '' } },
      orderBy: [{ ordem: 'asc' }, { criadoEm: 'asc' }],
      select: { id: true, arquivo: true, miniatura: true, largura: true, altura: true, descricaoAlt: true, tipoEvento: true },
    });
  }

  static aprovado(status: StatusAprovacaoFornecedor): boolean {
    return status === StatusAprovacaoFornecedor.APROVADO;
  }
}
