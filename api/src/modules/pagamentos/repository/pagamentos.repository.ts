import { Injectable } from '@nestjs/common';
import { Prisma, type Pagamento } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

@Injectable()
export class PagamentosRepository {
  constructor(private readonly prisma: PrismaService) {}

  criar(dados: Prisma.PagamentoUncheckedCreateInput, tx?: Prisma.TransactionClient): Promise<Pagamento> {
    const client = tx ?? this.prisma;
    return client.pagamento.create({ data: dados });
  }

  buscarPorId(id: string): Promise<Pagamento | null> {
    return this.prisma.pagamento.findUnique({ where: { id } });
  }

  listarPorContratacao(contratacaoId: string): Promise<Pagamento[]> {
    return this.prisma.pagamento.findMany({
      where: { contratacaoId },
      orderBy: { criadoEm: 'asc' },
    });
  }
}
