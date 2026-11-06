import { Prisma } from '../../src/generated/prisma/client';
import { calcularDesconto, gerarCodigo, normalizarCodigo, REGEX_CODIGO } from '../../src/modules/cupons/utils/cupom.util';

const d = (v: string) => new Prisma.Decimal(v);

describe('cupom.util', () => {
  it('percentual arredonda a 2 casas', () => {
    expect(calcularDesconto('PERCENTUAL', d('15'), d('33.33')).toFixed(2)).toBe('5.00');
    expect(calcularDesconto('PERCENTUAL', d('10'), d('80')).toFixed(2)).toBe('8.00');
  });
  it('valor fixo e o total nunca abaixo de R$ 1,00', () => {
    expect(calcularDesconto('VALOR_FIXO', d('15'), d('100')).toFixed(2)).toBe('15.00');
    expect(calcularDesconto('VALOR_FIXO', d('50'), d('20')).toFixed(2)).toBe('19.00');
    expect(calcularDesconto('VALOR_FIXO', d('5'), d('0.5')).toFixed(2)).toBe('0.00');
  });
  it('gera e normaliza códigos válidos', () => {
    for (let i = 0; i < 50; i++) expect(gerarCodigo()).toMatch(REGEX_CODIGO);
    expect(normalizarCodigo('  abc123 ')).toBe('ABC123');
  });
});
