'use client';

import { m, useMotionValue, useTransform } from 'motion/react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

const LIMITE = 72; // px puxados que disparam a atualização

/**
 * Puxar para atualizar (só em tela de toque, no topo da página): mostra um indicador que acompanha o dedo e,
 * ao soltar além do limite, recarrega os dados da tela com `router.refresh()`. O gesto vertical normal não é bloqueado.
 */
export function PuxarParaAtualizar() {
  const router = useRouter();
  const puxado = useMotionValue(0);
  const rotacao = useTransform(puxado, [0, LIMITE], [0, 270]);
  const opacidade = useTransform(puxado, [0, 20, LIMITE], [0, 0.6, 1]);
  const [atualizando, setAtualizando] = useState(false);
  const inicio = useRef<number | null>(null);

  useEffect(() => {
    if (!matchMedia('(hover: none)').matches) return;
    const aoIniciar = (e: TouchEvent) => {
      // Só no topo da página e fora de popups.
      inicio.current = window.scrollY <= 0 && !document.querySelector('dialog:modal') ? e.touches[0].clientY : null;
    };
    const aoMover = (e: TouchEvent) => {
      if (inicio.current === null) return;
      const dy = e.touches[0].clientY - inicio.current;
      if (dy <= 0 || window.scrollY > 0) {
        puxado.set(0);
        return;
      }
      puxado.set(Math.min(dy * 0.5, LIMITE * 1.4));
    };
    const aoSoltar = () => {
      if (inicio.current === null) return;
      inicio.current = null;
      if (puxado.get() >= LIMITE) {
        setAtualizando(true);
        router.refresh();
        setTimeout(() => setAtualizando(false), 900);
      }
      puxado.set(0);
    };
    window.addEventListener('touchstart', aoIniciar, { passive: true });
    window.addEventListener('touchmove', aoMover, { passive: true });
    window.addEventListener('touchend', aoSoltar);
    return () => {
      window.removeEventListener('touchstart', aoIniciar);
      window.removeEventListener('touchmove', aoMover);
      window.removeEventListener('touchend', aoSoltar);
    };
  }, [puxado, router]);

  return (
    <m.div aria-hidden="true" style={{ y: puxado, opacity: atualizando ? 1 : opacidade }} className="pointer-events-none fixed inset-x-0 top-14 z-10 flex justify-center md:hidden">
      <m.span style={{ rotate: atualizando ? undefined : rotacao }} className={`vidro-regular flex size-9 items-center justify-center rounded-full border border-combina-border-base shadow-dropdown ${atualizando ? 'spinner' : ''}`}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="text-combina-primary">
          <path d="M21 12a9 9 0 1 1-3-6.7" />
          <path d="M21 4v5h-5" />
        </svg>
      </m.span>
    </m.div>
  );
}
