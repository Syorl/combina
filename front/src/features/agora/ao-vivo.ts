'use client';

import { useEffect, useRef } from 'react';
import { io, type Socket } from 'socket.io-client';
import { obterTicketChat } from '@/features/chat/actions';

/**
 * Tempo real do Agora no mesmo gateway do chat (ticket de uso único pedido ao BFF; o JWT não sai do servidor).
 * Uma conexão por aba, aberta só enquanto alguma tela do Agora escuta. O evento traz no máximo o id e o status:
 * quem escuta relê o pedido pela Server Action (os dados sempre vêm da API, com checagem de dono).
 */
type Evento = 'agora:pedido' | 'agora:chamado';
type Aviso = { id?: string; pedidoId?: string; chamadoId?: string; status?: string };

let socket: Socket | null = null;
let usuarios = 0;
const ouvintes = new Map<Evento, Set<(a: Aviso) => void>>();
const aoConectar = new Set<() => void>();

async function conectar() {
  const primeiro = await obterTicketChat();
  if (!primeiro.ok || usuarios === 0 || socket) return;
  let ticket: string | null = primeiro.ticket;
  socket = io(primeiro.url || undefined, {
    transports: ['websocket'],
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 10_000,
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
  for (const nome of ['agora:pedido', 'agora:chamado'] as const) {
    socket.on(nome, (a: Aviso) => ouvintes.get(nome)?.forEach((o) => o(a ?? {})));
  }
  // Ao (re)conectar, quem escuta relê o estado: recupera o que mudou enquanto estava fora.
  socket.on('connect', () => aoConectar.forEach((o) => o()));
}

/** Escuta um evento do Agora; `aoMudar` é chamado a cada aviso e a cada reconexão. */
export function useAgoraAoVivo(evento: Evento, aoMudar: (a: Aviso) => void) {
  const ref = useRef(aoMudar);
  useEffect(() => {
    ref.current = aoMudar;
  });
  useEffect(() => {
    const ouvinte = (a: Aviso) => ref.current(a);
    const reconexao = () => ref.current({});
    if (!ouvintes.has(evento)) ouvintes.set(evento, new Set());
    ouvintes.get(evento)!.add(ouvinte);
    aoConectar.add(reconexao);
    usuarios += 1;
    if (usuarios === 1) void conectar();
    return () => {
      ouvintes.get(evento)?.delete(ouvinte);
      aoConectar.delete(reconexao);
      usuarios -= 1;
      if (usuarios === 0) {
        socket?.disconnect();
        socket = null;
      }
    };
  }, [evento]);
}
