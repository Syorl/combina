import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, StatusAprovacaoFornecedor, TipoDescontoCupom } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { SalvarFidelidadeDto } from '../dto/cupons.dto';
import { calcularDesconto, dec } from '../utils/cupom.util';

export interface RegraFidelidade {
  ativo: boolean;
  pedidosNecessarios: number;
  tipo: TipoDescontoCupom;
  valor: string;
  descricao: string;
}

export interface CartaoFidelidade extends RegraFidelidade {
  /** Selos já juntados no ciclo atual (0 a `pedidosNecessarios`). */
  selos: number;
  premioDisponivel: boolean;
}

const descreverRegra = (n: number, tipo: TipoDescontoCupom, valor: Prisma.Decimal) =>
  `A cada ${n} pedidos concluídos, ${tipo === TipoDescontoCupom.PERCENTUAL ? `${valor.toFixed(0)}% de desconto` : `R$ ${valor.toFixed(2).replace('.', ',')} de desconto`} no próximo.`;

/** Cartão fidelidade do Combina Agora: configuração do fornecedor, selos do cliente e resgate atômico no pedido. */
@Injectable()
export class FidelidadeService {
  constructor(private readonly prisma: PrismaService) {}

  async regraDoFornecedor(usuarioId: string): Promise<RegraFidelidade> {
    const perfil = await this.prisma.perfilFornecedor.findUnique({ where: { usuarioId }, select: { id: true } });
    if (!perfil) throw new NotFoundException('Crie o perfil da sua loja antes de configurar o cartão.');
    const regra = await this.prisma.fidelidadeAgora.findUnique({ where: { perfilFornecedorId: perfil.id } });
    if (!regra) return { ativo: false, pedidosNecessarios: 5, tipo: TipoDescontoCupom.VALOR_FIXO, valor: '15.00', descricao: 'Cartão desativado.' };
    return { ativo: regra.ativo, pedidosNecessarios: regra.pedidosNecessarios, tipo: regra.tipo, valor: dec(regra.valor), descricao: descreverRegra(regra.pedidosNecessarios, regra.tipo, regra.valor) };
  }

  async salvarRegra(usuarioId: string, dto: SalvarFidelidadeDto): Promise<RegraFidelidade> {
    const perfil = await this.prisma.perfilFornecedor.findUnique({ where: { usuarioId }, select: { id: true } });
    if (!perfil) throw new NotFoundException('Crie o perfil da sua loja antes de configurar o cartão.');
    const valor = new Prisma.Decimal(dto.valor);
    if (valor.lte(0)) throw new BadRequestException('O prêmio deve ser maior que zero.');
    if (dto.tipo === TipoDescontoCupom.PERCENTUAL && valor.gt(90)) throw new BadRequestException('O desconto percentual vai até 90%.');
    const dados = { ativo: dto.ativo, pedidosNecessarios: dto.pedidosNecessarios, tipo: dto.tipo, valor };
    await this.prisma.fidelidadeAgora.upsert({ where: { perfilFornecedorId: perfil.id }, create: { perfilFornecedorId: perfil.id, ...dados }, update: dados });
    return this.regraDoFornecedor(usuarioId);
  }

  /** Cartão de um cliente numa loja (só mostra se o fornecedor é aprovado e ativou o cartão). */
  async cartaoDoCliente(clienteId: string, perfilFornecedorId: string, cliente: Prisma.TransactionClient | PrismaService = this.prisma): Promise<CartaoFidelidade | null> {
    const regra = await cliente.fidelidadeAgora.findFirst({ where: { perfilFornecedorId, ativo: true, perfilFornecedor: { statusAprovacao: StatusAprovacaoFornecedor.APROVADO } } });
    if (!regra) return null;
    const [concluidos, resgates] = await Promise.all([
      cliente.pedidoAgora.count({ where: { clienteId, perfilFornecedorId, status: 'CONCLUIDO' } }),
      cliente.resgateFidelidade.count({ where: { clienteId, perfilFornecedorId } }),
    ]);
    const ciclo = Math.max(0, concluidos - resgates * regra.pedidosNecessarios);
    return {
      ativo: true,
      pedidosNecessarios: regra.pedidosNecessarios,
      tipo: regra.tipo,
      valor: dec(regra.valor),
      descricao: descreverRegra(regra.pedidosNecessarios, regra.tipo, regra.valor),
      selos: Math.min(ciclo, regra.pedidosNecessarios),
      premioDisponivel: ciclo >= regra.pedidosNecessarios,
    };
  }

  /**
   * Usa o prêmio do cartão no pedido, DENTRO da transação dele. Trava a regra (`FOR UPDATE`) e recalcula os selos:
   * dois pedidos ao mesmo tempo não usam o mesmo prêmio (e `pedidoAgoraId` é único). Devolve o desconto em reais ou null.
   */
  async resgatar(tx: Prisma.TransactionClient, clienteId: string, perfilFornecedorId: string, base: Prisma.Decimal, pedidoAgoraId: string): Promise<Prisma.Decimal | null> {
    await tx.$queryRaw`SELECT perfil_fornecedor_id FROM fidelidade_agora WHERE perfil_fornecedor_id = ${perfilFornecedorId}::uuid FOR UPDATE`;
    const cartao = await this.cartaoDoCliente(clienteId, perfilFornecedorId, tx);
    if (!cartao?.premioDisponivel) return null;
    const valorDesconto = calcularDesconto(cartao.tipo, new Prisma.Decimal(cartao.valor), base);
    await tx.resgateFidelidade.create({ data: { perfilFornecedorId, clienteId, pedidoAgoraId, valorDesconto } });
    return valorDesconto;
  }
}
