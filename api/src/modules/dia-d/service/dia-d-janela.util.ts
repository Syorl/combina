/**
 * Utilitário de cálculo da janela do Modo Dia D no fuso America/Sao_Paulo.
 *
 * Regra:
 * "No dia do evento (e na véspera, a partir das 18h)"
 * "Só funciona no dia do evento (fuso America/Sao_Paulo, de -6 h a +12 h do dia)."
 */
export function obterJanelaDiaD(dataEvento: Date): { inicio: Date; fim: Date } {
  const formatador = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const [ano, mes, dia] = formatador.format(dataEvento).split('-').map(Number);

  // Início do dia do evento em America/Sao_Paulo (UTC-3): 00:00:00 local = 03:00:00 UTC
  const inicioDiaUtcMs = Date.UTC(ano, mes - 1, dia, 3, 0, 0);

  // Véspera a partir das 18h (-6h em relação às 00h do dia do evento)
  const inicio = new Date(inicioDiaUtcMs - 6 * 60 * 60 * 1000);

  // +12h em relação ao final do dia do evento (24h do dia + 12h = 36h após o início do dia)
  const fim = new Date(inicioDiaUtcMs + 36 * 60 * 60 * 1000);

  return { inicio, fim };
}

export function estaNoPeriodoDiaD(dataEvento: Date | null | undefined, agora = new Date()): boolean {
  if (!dataEvento) return false;
  const { inicio, fim } = obterJanelaDiaD(dataEvento);
  return agora >= inicio && agora <= fim;
}
