'use client';

import { animate, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';

/**
 * Número que sobe até o valor (ex.: "Faltam 151 dias"): 300 ms, só na primeira vez que aparece.
 * O servidor e quem usa leitor de tela veem o valor final; com movimento reduzido ele aparece direto.
 */
export function Contador({ valor }: { valor: number }) {
  const reduzido = useReducedMotion();
  const [atual, setAtual] = useState(valor);
  const animou = useRef(false);
  useEffect(() => {
    if (reduzido || animou.current || valor < 2) return;
    animou.current = true;
    const c = animate(0, valor, { duration: 0.3, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => setAtual(Math.round(v)) });
    return () => c.stop();
  }, [valor, reduzido]);
  return (
    <>
      <span aria-hidden="true" className="tabular-nums">{atual}</span>
      <span className="sr-only">{valor}</span>
    </>
  );
}
