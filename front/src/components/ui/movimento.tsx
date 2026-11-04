'use client';

import { LazyMotion, MotionConfig } from 'motion/react';

/**
 * Provedor do Motion para o app todo: `LazyMotion` baixa os recursos (`domMax`: arrastar e layout) só depois da primeira pintura, fora do JS da
 * primeira carga (os componentes usam `m.*`, nunca `motion.*`) e `reducedMotion="user"` faz `prefers-reduced-motion` tirar deslocamento/escala (fica só opacidade).
 */
export function Movimento({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={() => import('./recursos-motion').then((r) => r.default)} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}

/** Mola curta e firme, no espírito dos tokens de movimento (sem balanço exagerado). */
export const MOLA = { type: 'spring', stiffness: 500, damping: 38, mass: 0.8 } as const;
