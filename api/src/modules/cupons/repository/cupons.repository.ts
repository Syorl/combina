import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

@Injectable()
export class CuponsRepository {
  constructor(private readonly prisma: PrismaService) {}

  perfilDoUsuario(usuarioId: string) {
    return this.prisma.perfilFornecedor.findUnique({ where: { usuarioId }, select: { id: true, nomeComercial: true } });
  }

  criar(data: Prisma.CupomUncheckedCreateInput) {
    return this.prisma.cupom.create({ data });
  }

  listarDoFornecedor(perfilFornecedorId: string) {
    return this.prisma.cupom.findMany({ where: { perfilFornecedorId }, orderBy: { criadoEm: 'desc' }, take: 100 });
  }

  buscarDoFornecedor(id: string, perfilFornecedorId: string) {
    return this.prisma.cupom.findFirst({ where: { id, perfilFornecedorId } });
  }

  atualizar(id: string, data: Prisma.CupomUpdateInput) {
    return this.prisma.cupom.update({ where: { id }, data });
  }

  async descontoPorCupom(ids: string[]): Promise<Map<string, Prisma.Decimal>> {
    if (ids.length === 0) return new Map();
    const grupos = await this.prisma.usoCupom.groupBy({ by: ['cupomId'], where: { cupomId: { in: ids } }, _sum: { valorDesconto: true } });
    return new Map(grupos.map((g) => [g.cupomId, g._sum.valorDesconto ?? new Prisma.Decimal(0)]));
  }

  buscarPorCodigo(codigo: string) {
    return this.prisma.cupom.findUnique({ where: { codigo } });
  }

  contarUsosDoUsuario(cupomId: string, usuarioId: string) {
    return this.prisma.usoCupom.count({ where: { cupomId, usuarioId } });
  }

  propostaDoOrganizador(propostaId: string, organizadorId: string) {
    return this.prisma.proposta.findFirst({
      where: { id: propostaId, solicitacao: { evento: { organizadorId } } },
      select: { id: true, valor: true, status: true, validaAte: true, solicitacao: { select: { perfilFornecedorId: true } } },
    });
  }

  meusCupons(donoUsuarioId: string) {
    return this.prisma.cupom.findMany({
      where: { donoUsuarioId, ativo: true, desativadoPorAdminEm: null, OR: [{ validoAte: null }, { validoAte: { gt: new Date() } }] },
      orderBy: { criadoEm: 'desc' },
      take: 20,
    });
  }

  async listarTodos(pagina: number, porPagina: number) {
    const [dados, total] = await Promise.all([
      this.prisma.cupom.findMany({ orderBy: { criadoEm: 'desc' }, skip: (pagina - 1) * porPagina, take: porPagina, include: { perfilFornecedor: { select: { nomeComercial: true } } } }),
      this.prisma.cupom.count(),
    ]);
    return { dados, total };
  }

  buscarPorId(id: string) {
    return this.prisma.cupom.findUnique({ where: { id } });
  }

  /** Cupom da plataforma para quem indicou: só a pessoa dona usa, uma vez. */
  async concederIndicacao(indicacaoId: string, indicadorId: string, codigo: string, validoAte: Date): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const marcada = await tx.indicacao.updateMany({ where: { id: indicacaoId, cupomAgoraEm: null }, data: { cupomAgoraEm: new Date() } });
      if (marcada.count !== 1) return false;
      await tx.cupom.create({ data: { donoUsuarioId: indicadorId, codigo, tipo: 'VALOR_FIXO', valor: new Prisma.Decimal(10), escopo: 'AGORA', limiteTotal: 1, limitePorCliente: 1, validoAte } });
      return true;
    });
  }

  indicacoesComPrimeiroPedido() {
    return this.prisma.indicacao.findMany({
      where: { cupomAgoraEm: null, indicado: { pedidosAgora: { some: { status: 'CONCLUIDO' } } } },
      select: { id: true, indicadorId: true },
      take: 50,
    });
  }
}
