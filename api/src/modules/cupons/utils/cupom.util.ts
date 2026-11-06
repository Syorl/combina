import { randomInt } from 'node:crypto';
import { Prisma, TipoDescontoCupom } from '../../../generated/prisma/client';

/** Mesma mensagem para "não existe", "expirado", "de outro fornecedor" etc.: ninguém descobre cupom por tentativa. */
export const MSG_CUPOM_INVALIDO = 'Cupom inválido ou expirado.';

const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const REGEX_CODIGO = /^[A-Z0-9]{4,16}$/;

export function normalizarCodigo(codigo: string): string {
  return codigo.trim().toUpperCase();
}

/** Código aleatório (sem letras ambíguas como O/0 e I/1). */
export function gerarCodigo(tamanho = 8): string {
  return Array.from({ length: tamanho }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');
}

/** Desconto em reais, arredondado a 2 casas; o total nunca fica abaixo de R$ 1,00 (sem pedido ou contrato de graça). */
export function calcularDesconto(tipo: TipoDescontoCupom, valor: Prisma.Decimal, base: Prisma.Decimal): Prisma.Decimal {
  const bruto = tipo === TipoDescontoCupom.PERCENTUAL ? base.mul(valor).div(100).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP) : valor;
  return Prisma.Decimal.min(bruto, Prisma.Decimal.max(base.sub(1), new Prisma.Decimal(0)));
}

export const dec = (v: Prisma.Decimal | string | number): string => new Prisma.Decimal(v).toFixed(2);
