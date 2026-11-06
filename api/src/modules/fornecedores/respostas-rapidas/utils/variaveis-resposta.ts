export interface ContextoRespostaRapida {
  nome?: string | null;
  evento?: string | null;
  data?: Date | string | null;
  convidados?: number | string | null;
}

/**
 * Remove qualquer tag HTML do texto garantindo saída estritamente em texto puro.
 */
export function sanitizarTextoPuro(texto: string): string {
  if (!texto) return '';
  return texto.replace(/<[^>]*>/g, '').trim();
}

/**
 * Formata data no padrão brasileiro (dd/MM/yyyy).
 */
export function formatarDataBr(data?: Date | string | null): string {
  if (!data) return 'a data combinada';
  try {
    const d = typeof data === 'string' ? new Date(data) : data;
    if (isNaN(d.getTime())) return 'a data combinada';
    return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(d);
  } catch {
    return 'a data combinada';
  }
}

/**
 * Substitui as variáveis no servidor e garante que o resultado sai como texto puro, sem HTML.
 * Variáveis suportadas:
 * - {nome}: primeiro nome do organizador
 * - {evento}: nome do evento
 * - {data}: data formatada (dd/MM/yyyy)
 * - {convidados}: número de convidados ou texto adequado
 */
export function substituirVariaveisResposta(
  texto: string,
  contexto?: ContextoRespostaRapida | null,
): string {
  if (!texto) return '';

  let resultado = texto;

  const nomeCompleto = contexto?.nome?.trim();
  const primeiroNome = nomeCompleto ? nomeCompleto.split(/\s+/)[0] : 'cliente';
  const nomeEvento = contexto?.evento?.trim() || 'seu evento';
  const dataFormatada = formatarDataBr(contexto?.data);
  const convidadosStr =
    contexto?.convidados !== undefined && contexto?.convidados !== null && String(contexto.convidados).trim() !== ''
      ? String(contexto.convidados).trim()
      : 'o número de';

  resultado = resultado.replaceAll('{nome}', primeiroNome);
  resultado = resultado.replaceAll('{evento}', nomeEvento);
  resultado = resultado.replaceAll('{data}', dataFormatada);
  resultado = resultado.replaceAll('{convidados}', convidadosStr);

  return sanitizarTextoPuro(resultado);
}
