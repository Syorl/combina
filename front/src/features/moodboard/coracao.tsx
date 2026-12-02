'use client';

import { AnimatePresence, m } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { MOLA } from '@/components/ui/movimento';
import { toast } from '@/components/ui/toasts';
import { vibrar } from '@/lib/vibrar';
import type { FotoSalva } from '@/types/dominio';
import { salvarNoMoodboard, tirarDoMoodboard } from './actions';

export interface ContextoMoodboard {
  eventos: Array<{ id: string; nome: string }>;
  salvas: FotoSalva[];
}

function Coracao({ cheio }: { cheio: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill={cheio ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <path d="M12 21s-7.5-4.6-9.6-9.2C1 8.6 3 5 6.6 5c2.1 0 3.6 1.2 5.4 3.2C13.8 6.2 15.3 5 17.4 5 21 5 23 8.6 21.6 11.8 19.5 16.4 12 21 12 21z" />
    </svg>
  );
}

/**
 * Coração sobre a foto do portfólio: guarda a foto no moodboard do evento.
 * Com um evento, alterna direto; com vários, abre a lista dos eventos (cada um marcado ou não).
 */
export function CoracaoMoodboard({ fotoId, descricao, contexto }: { fotoId: string; descricao: string; contexto: ContextoMoodboard }) {
  const router = useRouter();
  const [salvas, setSalvas] = useState<Record<string, string>>(() => Object.fromEntries(contexto.salvas.filter((s) => s.fotoId === fotoId).map((s) => [s.eventoId, s.itemId])));
  const [aberto, setAberto] = useState(false);
  const [pendente, iniciar] = useTransition();
  const caixa = useRef<HTMLDivElement>(null);
  const idMenu = useId();
  const cheio = Object.keys(salvas).length > 0;
  const { eventos } = contexto;

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: PointerEvent) => {
      if (!caixa.current?.contains(e.target as Node)) setAberto(false);
    };
    document.addEventListener('pointerdown', fora);
    return () => document.removeEventListener('pointerdown', fora);
  }, [aberto]);

  const alternar = (eventoId: string, nome: string) =>
    iniciar(async () => {
      const itemId = salvas[eventoId];
      if (itemId) {
        const r = await tirarDoMoodboard(eventoId, itemId);
        if (!r.ok) return void toast(r.erro, { tipo: 'erro' });
        setSalvas(({ [eventoId]: _, ...resto }) => resto);
        toast(`Tirada do moodboard de ${nome}.`);
        return;
      }
      const r = await salvarNoMoodboard(eventoId, fotoId);
      if (!r.ok) return void toast(r.erro, { tipo: 'erro' });
      vibrar(8);
      setSalvas((s) => ({ ...s, [eventoId]: r.dados.id }));
      toast(`Salva no moodboard de ${nome}.`, { tipo: 'sucesso', acao: { rotulo: 'Ver', aoClicar: () => router.push(`/organizador/eventos/${eventoId}/moodboard`) } });
    });

  if (eventos.length === 0) return null;
  const unico = eventos.length === 1 ? eventos[0] : null;

  return (
    <div ref={caixa} className="absolute right-2 top-2 z-10" onKeyDown={(e) => e.key === 'Escape' && setAberto(false)}>
      <m.button
        type="button"
        whileTap={{ scale: 0.85 }}
        disabled={pendente}
        aria-pressed={unico ? cheio : undefined}
        aria-expanded={unico ? undefined : aberto}
        aria-controls={unico ? undefined : idMenu}
        aria-label={unico ? (cheio ? `Tirar do moodboard: ${descricao}` : `Salvar no moodboard: ${descricao}`) : `Salvar no moodboard de um evento: ${descricao}`}
        onClick={() => (unico ? alternar(unico.id, unico.nome) : setAberto((a) => !a))}
        className={`vidro-fino grid size-10 place-items-center rounded-full shadow-card transition-colors ${cheio ? 'text-combina-primary' : 'text-combina-dark hover:text-combina-primary'}`}
      >
        <m.span key={String(cheio)} initial={{ scale: cheio ? 0.4 : 1 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 600, damping: 14 }}>
          <Coracao cheio={cheio} />
        </m.span>
      </m.button>
      <AnimatePresence>
        {aberto && !unico ? (
          <m.div
            id={idMenu}
            role="group"
            aria-label="Moodboards dos seus eventos"
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
            transition={MOLA}
            className="vidro-espesso vidro-pop absolute right-0 top-12 w-64 p-2"
          >
            <p className="px-2 pb-1 pt-1 text-xs font-bold text-combina-text-muted">Salvar no moodboard de</p>
            <ul>
              {eventos.map((e) => {
                const on = Boolean(salvas[e.id]);
                return (
                  <li key={e.id}>
                    <button type="button" role="checkbox" aria-checked={on} disabled={pendente} onClick={() => alternar(e.id, e.nome)} className="sem-pilula flex min-h-11 w-full items-center gap-2 rounded-xl px-2 text-left text-sm font-semibold hover:bg-combina-background">
                      <span aria-hidden="true" className={`grid size-5 place-items-center rounded-md border-2 text-[11px] ${on ? 'border-combina-primary bg-combina-primary text-combina-on-primary' : 'border-combina-border-focus'}`}>
                        {on ? '✓' : ''}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{e.nome}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {Object.keys(salvas)[0] ? (
              <Link href={`/organizador/eventos/${Object.keys(salvas)[0]}/moodboard`} className="mt-1 block rounded-xl px-2 py-2 text-xs font-bold text-combina-primary-dark hover:bg-combina-background">
                Abrir moodboard
              </Link>
            ) : null}
          </m.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
