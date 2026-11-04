'use client';

import { io, type Socket } from 'socket.io-client';
import { obterTicketChat } from '@/features/chat/actions';
import { totalNaoLidas } from './actions';

/**
 * Conexão única da caixa de conversas (uma por aba): recebe `conversa:atualizada` na sala do usuário,
 * mantém o total de não lidas (selo da navegação e título da página) e repassa cada aviso a quem escutar (a lista).
 */
export interface AvisoConversa {
  solicitacaoId: string;
  previa: string;
  naoLidas: number;
}

let socket: Socket | null = null;
let total = -1; // -1 = ainda não definido (quem lê usa o valor do servidor)
let temporizador: ReturnType<typeof setTimeout> | null = null;
let usuarios = 0;
const ouvintesTotal = new Set<() => void>();
const ouvintesAviso = new Set<(a: AvisoConversa) => void>();

const avisarTotal = () => ouvintesTotal.forEach((o) => o());

/** Recalcula o total no servidor (agrupa rajadas de mensagens numa só consulta). */
export function atualizarTotal(): void {
  if (temporizador) clearTimeout(temporizador);
  temporizador = setTimeout(async () => {
    total = await totalNaoLidas();
    avisarTotal();
  }, 300);
}

export const assinarTotal = (o: () => void) => {
  ouvintesTotal.add(o);
  return () => void ouvintesTotal.delete(o);
};
export const lerTotal = () => total;
export const escutarAvisos = (o: (a: AvisoConversa) => void) => {
  ouvintesAviso.add(o);
  return () => void ouvintesAviso.delete(o);
};

export function iniciar(inicial: number): () => void {
  usuarios += 1;
  if (usuarios === 1) {
    total = inicial;
    avisarTotal();
    void conectar();
  }
  return () => {
    usuarios -= 1;
    if (usuarios === 0) {
      socket?.disconnect();
      socket = null;
    }
  };
}

async function conectar() {
  const primeiro = await obterTicketChat();
  if (!primeiro.ok || usuarios === 0) return;
  let ticket: string | null = primeiro.ticket;
  socket = io(primeiro.url || undefined, {
    transports: ['websocket'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10_000,
    // Cada (re)conexão pede um ticket novo (uso único).
    auth: (entregar) => {
      if (ticket) {
        const t = ticket;
        ticket = null;
        entregar({ ticket: t });
        return;
      }
      void obterTicketChat().then((r) => entregar(r.ok ? { ticket: r.ticket } : {}));
    },
  });
  socket.on('conversa:atualizada', (a: AvisoConversa) => {
    ouvintesAviso.forEach((o) => o(a));
    atualizarTotal();
  });
  // Ao reconectar, recupera o que chegou enquanto estava fora.
  socket.on('connect', () => atualizarTotal());
}
