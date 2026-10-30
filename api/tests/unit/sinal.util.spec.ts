import { Prisma } from '../../src/generated/prisma/client';
import {
  calcularSinalESaldo,
  gerarNumeroReciboCMB,
} from '../../src/modules/propostas/utils/sinal.util';

describe('Sinal e Recibo - Utilitários', () => {
  describe('calcularSinalESaldo', () => {
    it('deve calcular 40% de 7.200,00 como sinal de 2.880,00 e saldo de 4.320,00', () => {
      const { percentualSinal, valorSinal, saldoRestante } = calcularSinalESaldo(
        new Prisma.Decimal('7200.00'),
        40,
      );

      expect(percentualSinal).toBe(40);
      expect(valorSinal.toString()).toBe('2880');
      expect(saldoRestante.toString()).toBe('4320');
      expect(valorSinal.plus(saldoRestante).toString()).toBe('7200');
    });

    it('deve calcular 30% de 100,01 com arredondamento ROUND_HALF_UP (30,00) e saldo de 70,01', () => {
      const { percentualSinal, valorSinal, saldoRestante } = calcularSinalESaldo(
        new Prisma.Decimal('100.01'),
        30,
      );

      expect(percentualSinal).toBe(30);
      expect(valorSinal.toString()).toBe('30');
      expect(saldoRestante.toString()).toBe('70.01');
      expect(valorSinal.plus(saldoRestante).toString()).toBe('100.01');
    });

    it('deve aplicar percentual padrão de 40% se omitido ou nulo', () => {
      const { percentualSinal, valorSinal, saldoRestante } = calcularSinalESaldo(
        new Prisma.Decimal('1000.00'),
      );

      expect(percentualSinal).toBe(40);
      expect(valorSinal.toString()).toBe('400');
      expect(saldoRestante.toString()).toBe('600');
    });

    it('deve limitar o percentual entre 30% e 50%', () => {
      const menor = calcularSinalESaldo(new Prisma.Decimal('1000.00'), 10);
      expect(menor.percentualSinal).toBe(30);
      expect(menor.valorSinal.toString()).toBe('300');

      const maior = calcularSinalESaldo(new Prisma.Decimal('1000.00'), 80);
      expect(maior.percentualSinal).toBe(50);
      expect(maior.valorSinal.toString()).toBe('500');
    });
  });

  describe('gerarNumeroReciboCMB', () => {
    it('deve formatar o recibo sequencial com prefixo CMB e 6 dígitos', async () => {
      const mockTx = {
        $queryRawUnsafe: jest.fn().mockResolvedValue([{ nextval: '42' }]),
      } as unknown as Prisma.TransactionClient;

      const recibo = await gerarNumeroReciboCMB(mockTx);
      expect(recibo).toBe('CMB-000042');
    });
  });
});
