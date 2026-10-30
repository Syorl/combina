import { Prisma } from '../../../generated/prisma/client';

export interface CalculoSinal {
  percentualSinal: number;
  valorSinal: Prisma.Decimal;
  saldoRestante: Prisma.Decimal;
}

/**
 * Calcula o valor do sinal e o saldo restante a partir do valor total e do percentual acordado (30% a 50%, padrão 40%).
 * Utiliza arredondamento padrão bancário ROUND_HALF_UP com 2 casas decimais.
 */
export function calcularSinalESaldo(
  valorTotal: Prisma.Decimal | number | string,
  percentual: number = 40,
): CalculoSinal {
  const percentualNormalizado = Math.min(Math.max(percentual || 40, 30), 50);
  const valor = new Prisma.Decimal(valorTotal);

  const valorSinal = valor
    .mul(percentualNormalizado)
    .div(100)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

  const saldoRestante = valor.sub(valorSinal);

  return {
    percentualSinal: percentualNormalizado,
    valorSinal,
    saldoRestante,
  };
}

/**
 * Gera um identificador sequencial de recibo formatado como CMB-000001
 * utilizando a sequence do banco de dados relacional para garantia estrita de concorrência.
 */
export async function gerarNumeroReciboCMB(tx: Prisma.TransactionClient): Promise<string> {
  const resultado: Array<{ nextval: string | number | bigint }> = await tx.$queryRawUnsafe(
    "SELECT nextval('recibo_cmb_seq');",
  );
  const numero = Number(resultado[0].nextval);
  return `CMB-${String(numero).padStart(6, '0')}`;
}
