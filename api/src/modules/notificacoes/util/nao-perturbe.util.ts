import { TipoNotificacao } from '../../../generated/prisma/client';

/** Janela de agrupamento: notificações do mesmo tipo e evento dentro dela viram uma só. */
export const JANELA_AGRUPAMENTO_MS = 10 * 60 * 1000;

export const NAO_PERTURBE_PADRAO = { ativo: false, inicio: '22:00', fim: '08:00' } as const;

export const HORA_VALIDA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Minutos desde a meia-noite no fuso de Brasília. */
export function minutosEmBrasilia(data: Date): number {
  const partes = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(data);
  const h = Number(partes.find((p) => p.type === 'hour')?.value ?? 0);
  const m = Number(partes.find((p) => p.type === 'minute')?.value ?? 0);
  return h * 60 + m;
}

const paraMinutos = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

/** `true` se `agora` cai dentro do período (que pode atravessar a meia-noite, ex.: 22:00–08:00). */
export function dentroDoPeriodo(inicio: string, fim: string, agora: Date): boolean {
  if (!HORA_VALIDA.test(inicio) || !HORA_VALIDA.test(fim) || inicio === fim) return false;
  const a = paraMinutos(inicio);
  const b = paraMinutos(fim);
  const m = minutosEmBrasilia(agora);
  return a < b ? m >= a && m < b : m >= a || m < b;
}

/** Singular, plural e se o substantivo é feminino ("novas propostas" / "novos pedidos"). */
const ROTULOS: Partial<Record<TipoNotificacao, [string, string, boolean]>> = {
  PROPOSTA_RECEBIDA: ['proposta', 'propostas', true],
  MENSAGEM_RECEBIDA: ['mensagem', 'mensagens', true],
  SOLICITACAO_RECEBIDA: ['pedido de orçamento', 'pedidos de orçamento', false],
  PROPOSTA_ACEITA: ['proposta aceita', 'propostas aceitas', true],
  SINAL_PAGO: ['sinal pago', 'sinais pagos', false],
  AGORA_PEDIDO_RECEBIDO: ['pedido do Agora', 'pedidos do Agora', false],
  AGORA_PEDIDO_ATUALIZADO: ['atualização de pedido', 'atualizações de pedido', true],
  AVALIACAO_RECEBIDA: ['avaliação', 'avaliações', true],
  CONVITE_EQUIPE: ['convite de equipe', 'convites de equipe', false],
};
const PADRAO: [string, string, boolean] = ['atualização', 'atualizações', true];

export function rotuloContagem(tipo: TipoNotificacao, n: number): string {
  const [um, varios] = ROTULOS[tipo] ?? PADRAO;
  return `${n} ${n === 1 ? um : varios}`;
}

/** "3 novas propostas para Aniversário da Ana". */
export function tituloAgrupado(tipo: TipoNotificacao, n: number, eventoNome?: string | null): string {
  const [, varios, feminino] = ROTULOS[tipo] ?? PADRAO;
  const texto = `${n} ${feminino ? 'novas' : 'novos'} ${varios}${eventoNome ? ` para ${eventoNome}` : ''}`;
  return texto.length > 120 ? `${texto.slice(0, 117)}...` : texto;
}

/** "Enquanto você descansava: 3 propostas, 2 mensagens". */
export function textoResumo(contagens: Array<[TipoNotificacao, number]>): string {
  return `Enquanto você descansava: ${contagens.map(([t, n]) => rotuloContagem(t, n)).join(', ')}`;
}
