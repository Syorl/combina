import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client';
import { CuponsService } from './cupons.service';
import { FidelidadeService } from './fidelidade.service';

export interface BeneficiosAplicados {
  desconto: Prisma.Decimal;
  descontoFidelidade: Prisma.Decimal;
  cupomId: string | null;
}

/**
 * Devolve o cupom e o prêmio de fidelidade de um pedido que não foi adiante (recusado, cancelado ou expirado).
 * Roda dentro da transação da mudança de status; é idempotente (sem uso registrado, não faz nada).
 */
export async function liberarBeneficiosDoPedido(tx: Prisma.TransactionClient, pedidoAgoraId: string): Promise<void> {
  const usos = await tx.usoCupom.findMany({ where: { pedidoAgoraId }, select: { id: true, cupomId: true } });
  for (const uso of usos) {
    await tx.usoCupom.delete({ where: { id: uso.id } });
    await tx.$executeRaw`UPDATE cupons SET usos_totais = GREATEST(usos_totais - 1, 0) WHERE id = ${uso.cupomId}::uuid`;
  }
  await tx.resgateFidelidade.deleteMany({ where: { pedidoAgoraId } });
}

/** Aplica cupom e cartão fidelidade ao pedido do Agora, na transação dele. Os valores nunca vêm do cliente. */
@Injectable()
export class BeneficiosPedidoService {
  constructor(
    private readonly cupons: CuponsService,
    private readonly fidelidade: FidelidadeService,
  ) {}

  async aplicar(
    tx: Prisma.TransactionClient,
    p: { clienteId: string; perfilFornecedorId: string; pedidoAgoraId: string; subtotal: Prisma.Decimal; codigoCupom?: string },
  ): Promise<BeneficiosAplicados> {
    let desconto = new Prisma.Decimal(0);
    let cupomId: string | null = null;
    if (p.codigoCupom) {
      const uso = await this.cupons.consumir(tx, p.clienteId, {
        codigo: p.codigoCupom,
        contexto: 'AGORA',
        perfilFornecedorId: p.perfilFornecedorId,
        base: p.subtotal,
        pedidoAgoraId: p.pedidoAgoraId,
      });
      desconto = uso.valorDesconto;
      cupomId = uso.cupomId;
    }
    // O prêmio do cartão é automático e vale sobre o que sobrou depois do cupom.
    const premio = await this.fidelidade.resgatar(tx, p.clienteId, p.perfilFornecedorId, p.subtotal.sub(desconto), p.pedidoAgoraId);
    return { desconto, descontoFidelidade: premio ?? new Prisma.Decimal(0), cupomId };
  }
}
