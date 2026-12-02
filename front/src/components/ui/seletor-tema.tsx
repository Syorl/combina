'use client';

import { useState } from 'react';
import { TEMAS, type Tema } from '@/lib/tema';
import { Icone, type NomeIcone } from './icones';

const OPCOES: Record<Tema, [string, NomeIcone]> = {
  sistema: ['Sistema', 'monitor'],
  claro: ['Claro', 'sol'],
  escuro: ['Escuro', 'lua'],
};

/** Troca o tema na hora (atributo no <html>), grava no cookie `tema` (lido no servidor, sem piscar) e usa a transição de página do navegador. */
function aplicar(tema: Tema) {
  const trocar = () => {
    document.documentElement.dataset.tema = tema;
    document.cookie = `tema=${tema}; path=/; max-age=31536000; samesite=lax`;
    const cor = tema === 'escuro' || (tema === 'sistema' && matchMedia('(prefers-color-scheme: dark)').matches) ? '#14101C' : '#D6246E';
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = cor;
    document.head.appendChild(meta);
  };
  const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduzido && 'startViewTransition' in document) (document as Document & { startViewTransition: (f: () => void) => unknown }).startViewTransition(trocar);
  else trocar();
}

/** Alterna entre claro e escuro a partir do que está valendo agora (inclusive quando o tema é "Sistema"). */
export function alternarTema(): Tema {
  const atual = document.documentElement.dataset.tema;
  const escuroAgora = atual === 'escuro' || (atual !== 'claro' && matchMedia('(prefers-color-scheme: dark)').matches);
  const novo: Tema = escuroAgora ? 'claro' : 'escuro';
  aplicar(novo);
  return novo;
}

/** Escolha entre Sistema, Claro e Escuro: grupo de opções com setas do teclado e estado em `aria-checked`. */
export function SeletorTema({ inicial }: { inicial: Tema }) {
  const [tema, setTema] = useState<Tema>(inicial);
  const escolher = (t: Tema) => {
    setTema(t);
    aplicar(t);
  };
  return (
    <div role="radiogroup" aria-label="Aparência" className="grid grid-cols-3 gap-1 rounded-[12px] border border-combina-border-base bg-combina-background p-1">
      {TEMAS.map((t) => (
        <button
          key={t}
          type="button"
          role="radio"
          aria-checked={tema === t}
          tabIndex={tema === t ? 0 : -1}
          onClick={() => escolher(t)}
          onKeyDown={(e) => {
            const i = TEMAS.indexOf(t);
            const proximo = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (i + 1) % 3 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (i + 2) % 3 : -1;
            if (proximo < 0) return;
            e.preventDefault();
            escolher(TEMAS[proximo]);
            (e.currentTarget.parentElement?.children[proximo] as HTMLElement | undefined)?.focus();
          }}
          className={`sem-pilula inline-flex min-h-11 items-center justify-center gap-2 rounded-[9px] px-3 text-sm font-semibold transition-colors ${tema === t ? 'border border-combina-border-base bg-combina-surface text-combina-dark' : 'text-combina-text-muted hover:text-combina-dark'}`}
        >
          <Icone nome={OPCOES[t][1]} tamanho={16} /> {OPCOES[t][0]}
        </button>
      ))}
    </div>
  );
}
