import { adicionarDiasUteis } from '../../src/modules/contratacoes/utils/dias-uteis.util';

describe('Dias Úteis - Utilitários', () => {
  it('deve adicionar 2 dias úteis para um evento na quarta-feira resultando em sexta-feira', () => {
    // 2026-11-04 é uma quarta-feira
    const quarta = new Date(Date.UTC(2026, 10, 4, 18, 0, 0));
    const repasse = adicionarDiasUteis(quarta, 2);

    expect(repasse.getUTCDay()).toBe(5); // Sexta-feira
    expect(repasse.getUTCDate()).toBe(6);
  });

  it('deve adicionar 2 dias úteis para um evento na quinta-feira pulando o fim de semana (segunda-feira)', () => {
    // 2026-11-05 é uma quinta-feira
    const quinta = new Date(Date.UTC(2026, 10, 5, 20, 0, 0));
    const repasse = adicionarDiasUteis(quinta, 2);

    expect(repasse.getUTCDay()).toBe(1); // Segunda-feira
    expect(repasse.getUTCDate()).toBe(9);
  });

  it('deve adicionar 2 dias úteis para um evento no sábado resultando em terça-feira', () => {
    // 2026-11-07 é um sábado
    const sabado = new Date(Date.UTC(2026, 10, 7, 22, 0, 0));
    const repasse = adicionarDiasUteis(sabado, 2);

    expect(repasse.getUTCDay()).toBe(2); // Terça-feira
    expect(repasse.getUTCDate()).toBe(10);
  });
});
