import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ModoPagamento,
  Prisma,
  StatusPagamento,
  TipoPagamento,
  type Pagamento,
} from '../../../generated/prisma/client';
import { PagamentosRepository } from '../repository/pagamentos.repository';

@Injectable()
export class PagamentosService implements OnModuleInit {
  constructor(
    private readonly config: ConfigService,
    private readonly pagamentos: PagamentosRepository,
  ) {
    this.validarModo();
  }

  onModuleInit(): void {
    this.validarModo();
  }

  private validarModo(): void {
    const modo = this.config.get<string>('PAGAMENTO_MODO', 'simulado');
    if (modo !== 'simulado') {
      throw new Error(`PAGAMENTO_MODO inválido: ${modo}. Apenas o modo 'simulado' é suportado.`);
    }
  }

  processarPagamentoSimulado(
    contratacaoId: string,
    valor: Prisma.Decimal,
    tx?: Prisma.TransactionClient,
  ): Promise<Pagamento> {
    return this.pagamentos.criar(
      {
        contratacaoId,
        tipo: TipoPagamento.PAGAMENTO,
        valor,
        status: StatusPagamento.PAGO,
        modo: ModoPagamento.SIMULADO,
      },
      tx,
    );
  }

  processarReembolsoSimulado(
    contratacaoId: string,
    valor: Prisma.Decimal,
    tx?: Prisma.TransactionClient,
  ): Promise<Pagamento> {
    return this.pagamentos.criar(
      {
        contratacaoId,
        tipo: TipoPagamento.REEMBOLSO,
        valor,
        status: StatusPagamento.PAGO,
        modo: ModoPagamento.SIMULADO,
      },
      tx,
    );
  }
}
