'use client';

import { io, type Socket } from 'socket.io-client';
import { obterTicketChat } from '@/features/chat/actions';

/**
 * Conexão do painel do Combina Agora com o socket da API (mesmo ticket de uso único do chat).
 * Escuta `agora:pedido` e `agora:chamado`; quem usa só precisa saber que "algo mudou" e recarregar a fila.
 * Devolve a função que encerra a conexão.
 */
export function conectarAgora(aoMudar: (tipo: 'pedido' | 'chamado') => void, aoConectar?: (conectado: boolean) => void): () => void {
  let socket: Socket | null = null;
  let encerrado = false;

  void (async () => {
    const primeiro = await obterTicketChat();
    if (!primeiro.ok || encerrado) return;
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
    socket.on('agora:pedido', () => aoMudar('pedido'));
    socket.on('agora:chamado', () => aoMudar('chamado'));
    // Ao reconectar, recupera o que chegou enquanto estava fora.
    socket.on('connect', () => {
      aoConectar?.(true);
      aoMudar('pedido');
    });
    socket.on('disconnect', () => aoConectar?.(false));
  })();

  return () => {
    encerrado = true;
    socket?.disconnect();
    socket = null;
  };
}

const CHAVE_SOM = 'combina:agora:som';

export function somLigado(): boolean {
  try {
    return localStorage.getItem(CHAVE_SOM) !== 'off';
  } catch {
    return true;
  }
}

export function guardarSom(ligado: boolean): void {
  try {
    localStorage.setItem(CHAVE_SOM, ligado ? 'on' : 'off');
  } catch {
    // sem armazenamento: vale só nesta visita
  }
}

let contexto: AudioContext | null = null;

/** Cria/retoma o áudio. Precisa ser chamado dentro de um toque do usuário (regra dos navegadores). */
export function liberarSom(): void {
  try {
    const Classe = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Classe) return;
    contexto ??= new Classe();
    if (contexto.state === 'suspended') void contexto.resume();
  } catch {
    // sem áudio neste navegador
  }
}

/** Toque curto de duas notas (sintetizado: não precisa de arquivo de áudio). */
export function tocarSomPedido(): void {
  if (!contexto || contexto.state !== 'running') return;
  try {
    const ctx = contexto;
    const inicio = ctx.currentTime + 0.02;
    [[880, 0], [1175, 0.18]].forEach(([freq, atraso]) => {
      const osc = ctx.createOscillator();
      const ganho = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      ganho.gain.setValueAtTime(0.0001, inicio + atraso);
      ganho.gain.exponentialRampToValueAtTime(0.25, inicio + atraso + 0.02);
      ganho.gain.exponentialRampToValueAtTime(0.0001, inicio + atraso + 0.28);
      osc.connect(ganho).connect(ctx.destination);
      osc.start(inicio + atraso);
      osc.stop(inicio + atraso + 0.3);
    });
  } catch {
    // ignora falha de áudio
  }
}
