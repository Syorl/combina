'use client';

import { useSyncExternalStore } from 'react';
import type { SeloAgora } from '@/types/agora-cliente';
import { SELOS_AGORA } from './rotulos';

/* ===== Relógio compartilhado (um setInterval por aba, só enquanto alguém lê) ===== */
let agora = typeof window === 'undefined' ? 0 : Date.now();
let timer: ReturnType<typeof setInterval> | null = null;
const leitores = new Set<() => void>();

function assinar(o: () => void) {
  leitores.add(o);
  if (!timer) {
    agora = Date.now();
    timer = setInterval(() => {
      agora = Date.now();
      leitores.forEach((l) => l());
    }, 1000);
  }
  return () => {
    leitores.delete(o);
    if (leitores.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

/** Hora atual que anda de segundo em segundo (0 no servidor: quem usa trata como "ainda não sei"). */
export function useAgora(): number {
  return useSyncExternalStore(
    assinar,
    () => agora,
    () => 0,
  );
}

/** "09:41" a partir de milissegundos; "—" se negativo ou desconhecido. */
export function mmss(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '00:00';
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const min = Math.floor((s % 3600) / 60);
  const seg = s % 60;
  const dois = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${dois(min)}:${dois(seg)}` : `${dois(min)}:${dois(seg)}`;
}

/** "20:30" a partir de ISO ou de um horário já no formato "20:30"; outro texto volta como veio. */
export function horaCurta(valor: string | null | undefined): string {
  if (!valor) return '';
  if (/^\d{1,2}:\d{2}$/.test(valor)) return valor.padStart(5, '0');
  if (Number.isNaN(Date.parse(valor))) return valor;
  return new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(new Date(valor));
}

/** Fecha às "23h" ou "22h30". */
export function fechaAs(iso: string | null | undefined): string {
  if (!iso) return '';
  const [h, m] = horaCurta(iso).split(':');
  return m === '00' ? `${Number(h)}h` : `${Number(h)}h${m}`;
}

/* ===== Estrelas e selos ===== */
export function Nota({ nota, total }: { nota: number | null; total?: number }) {
  if (nota === null || nota === undefined) return <span className="text-xs font-semibold text-combina-text-muted">Novo por aqui</span>;
  return (
    <span className="inline-flex items-center gap-1 text-xs font-bold text-combina-warning-text" aria-label={`Nota ${nota.toFixed(1).replace('.', ',')} de 5${total ? `, ${total} avaliações` : ''}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-3.5 fill-current">
        <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.3L5.8 21 7 14.2 2 9.3l6.9-1z" />
      </svg>
      {nota.toFixed(1).replace('.', ',')}
      {total ? <span className="font-semibold text-combina-text-muted">({total})</span> : null}
    </span>
  );
}

const COR_SELO: Record<SeloAgora, string> = {
  RESPONDE_RAPIDO: 'bg-combina-info-bg text-combina-info-text',
  SUPER_FORNECEDOR: 'bg-combina-warning-bg text-combina-warning-text',
  ORGANIZADOR_CONFIAVEL: 'bg-combina-success-bg text-combina-success-text',
};

export function SelosAgora({ selos }: { selos: SeloAgora[] | undefined }) {
  const lista = (selos ?? []).filter((s) => s in SELOS_AGORA);
  if (lista.length === 0) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {lista.map((s) => (
        <span key={s} title={SELOS_AGORA[s].dica} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${COR_SELO[s]}`}>
          {s === 'RESPONDE_RAPIDO' ? '⚡' : s === 'SUPER_FORNECEDOR' ? '🏅' : '🤝'} {SELOS_AGORA[s].rotulo}
        </span>
      ))}
    </span>
  );
}

/** Anel de contagem regressiva (SVG). `fracao` de 0 a 1 do tempo que resta. */
export function Anel({ fracao, tamanho = 160, espessura = 10, children, urgente }: { fracao: number; tamanho?: number; espessura?: number; children?: React.ReactNode; urgente?: boolean }) {
  const r = (tamanho - espessura) / 2;
  const circ = 2 * Math.PI * r;
  const f = Math.min(1, Math.max(0, fracao));
  return (
    <div className="relative grid place-items-center" style={{ width: tamanho, height: tamanho }}>
      <svg aria-hidden="true" width={tamanho} height={tamanho} className="-rotate-90">
        <circle cx={tamanho / 2} cy={tamanho / 2} r={r} fill="none" strokeWidth={espessura} className="stroke-combina-border-light" />
        <circle
          cx={tamanho / 2}
          cy={tamanho / 2}
          r={r}
          fill="none"
          strokeWidth={espessura}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - f)}
          className={`agora-anel ${urgente ? 'stroke-combina-danger-text' : 'stroke-combina-primary'}`}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}
