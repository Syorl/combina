import { estaNoPeriodoDiaD, obterJanelaDiaD } from '../../src/modules/dia-d/service/dia-d-janela.util';

describe('dia-d-janela.util (unitário)', () => {
  // Vamos usar um evento no dia 15/10/2026
  // No fuso America/Sao_Paulo (UTC-3):
  // 15/10/2026 00:00 SP = 15/10/2026 03:00 UTC
  // Janela início: 14/10/2026 18:00 SP = 14/10/2026 21:00 UTC
  // Janela fim: 16/10/2026 12:00 SP = 16/10/2026 15:00 UTC
  const dataEvento = new Date('2026-10-15T03:00:00.000Z');

  describe('obterJanelaDiaD', () => {
    it('calcula o intervalo correto de 18h da véspera até 12h do dia seguinte', () => {
      const janela = obterJanelaDiaD(dataEvento);
      expect(janela.inicio.toISOString()).toBe('2026-10-14T21:00:00.000Z');
      expect(janela.fim.toISOString()).toBe('2026-10-16T15:00:00.000Z');
    });
  });

  describe('estaNoPeriodoDiaD', () => {
    it('retorna false para data do evento nula ou indefinida', () => {
      expect(estaNoPeriodoDiaD(null, new Date())).toBe(false);
      expect(estaNoPeriodoDiaD(undefined, new Date())).toBe(false);
    });

    it('retorna false antes das 18h da véspera', () => {
      // 14/10/2026 17:59 SP = 20:59 UTC
      const antes = new Date('2026-10-14T20:59:00.000Z');
      expect(estaNoPeriodoDiaD(dataEvento, antes)).toBe(false);
    });

    it('retorna true a partir das 18h da véspera', () => {
      // 14/10/2026 18:00 SP = 21:00 UTC
      const noInicio = new Date('2026-10-14T21:00:00.000Z');
      expect(estaNoPeriodoDiaD(dataEvento, noInicio)).toBe(true);
    });

    it('retorna true durante o dia do evento', () => {
      // 15/10/2026 14:00 SP = 17:00 UTC
      const durante = new Date('2026-10-15T17:00:00.000Z');
      expect(estaNoPeriodoDiaD(dataEvento, durante)).toBe(true);
    });

    it('retorna true até as 12h do dia seguinte', () => {
      // 16/10/2026 11:59 SP = 14:59 UTC
      const quaseNoFim = new Date('2026-10-16T14:59:00.000Z');
      expect(estaNoPeriodoDiaD(dataEvento, quaseNoFim)).toBe(true);
    });

    it('retorna false após as 12h do dia seguinte', () => {
      // 16/10/2026 12:01 SP = 15:01 UTC
      const apos = new Date('2026-10-16T15:01:00.000Z');
      expect(estaNoPeriodoDiaD(dataEvento, apos)).toBe(false);
    });
  });
});
