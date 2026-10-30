import { PapelCancelamento, Prisma } from '../../../generated/prisma/client';

export function calcularReembolso(
  papel: PapelCancelamento,
  valorTotal: Prisma.Decimal,
  dataEvento: Date,
  dataCancelamento: Date = new Date(),
): Prisma.Decimal {
  if (papel === PapelCancelamento.FORNECEDOR) {
    return new Prisma.Decimal(valorTotal);
  }

  // Organizador:
  // até 7 dias antes da data do evento -> 100%
  // menos de 7 dias -> 50%
  const diffMs = dataEvento.getTime() - dataCancelamento.getTime();
  const seteDiasMs = 7 * 24 * 60 * 60 * 1000;

  if (diffMs >= seteDiasMs) {
    return new Prisma.Decimal(valorTotal);
  }

  return new Prisma.Decimal(valorTotal)
    .mul(0.5)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}
