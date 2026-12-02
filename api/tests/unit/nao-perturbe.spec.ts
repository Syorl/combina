import { TipoNotificacao } from '../../src/generated/prisma/client';
import { dentroDoPeriodo, minutosEmBrasilia, textoResumo, tituloAgrupado } from '../../src/modules/notificacoes/util/nao-perturbe.util';

/** Horário de Brasília (UTC-3, sem horário de verão) → Date. */
const em = (hhmm: string) => new Date(`2026-11-10T${hhmm}:00-03:00`);

describe('Não perturbe: janela de horário', () => {
  it('lê o horário no fuso de Brasília', () => {
    expect(minutosEmBrasilia(em('22:30'))).toBe(22 * 60 + 30);
  });

  it('período que atravessa a meia-noite (22:00–08:00)', () => {
    expect(dentroDoPeriodo('22:00', '08:00', em('23:59'))).toBe(true);
    expect(dentroDoPeriodo('22:00', '08:00', em('03:00'))).toBe(true);
    expect(dentroDoPeriodo('22:00', '08:00', em('07:59'))).toBe(true);
    expect(dentroDoPeriodo('22:00', '08:00', em('08:00'))).toBe(false);
    expect(dentroDoPeriodo('22:00', '08:00', em('12:00'))).toBe(false);
    expect(dentroDoPeriodo('22:00', '08:00', em('21:59'))).toBe(false);
  });

  it('período no mesmo dia (13:00–14:00) e entradas inválidas', () => {
    expect(dentroDoPeriodo('13:00', '14:00', em('13:30'))).toBe(true);
    expect(dentroDoPeriodo('13:00', '14:00', em('14:00'))).toBe(false);
    expect(dentroDoPeriodo('10:00', '10:00', em('10:00'))).toBe(false);
    expect(dentroDoPeriodo('25:00', '08:00', em('03:00'))).toBe(false);
  });
});

describe('Textos de agrupamento e resumo', () => {
  it('título agrupado com gênero e evento', () => {
    expect(tituloAgrupado(TipoNotificacao.PROPOSTA_RECEBIDA, 3, 'Aniversário da Ana')).toBe('3 novas propostas para Aniversário da Ana');
    expect(tituloAgrupado(TipoNotificacao.SOLICITACAO_RECEBIDA, 2, 'Casamento')).toBe('2 novos pedidos de orçamento para Casamento');
  });

  it('resumo do fim do período', () => {
    expect(
      textoResumo([
        [TipoNotificacao.PROPOSTA_RECEBIDA, 3],
        [TipoNotificacao.MENSAGEM_RECEBIDA, 1],
      ]),
    ).toBe('Enquanto você descansava: 3 propostas, 1 mensagem');
  });
});
