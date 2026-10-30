'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

function restante(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}h ${String(m).padStart(2, '0')}min ${String(s).padStart(2, '0')}s`;
}

/**
 * Contagem regressiva da pré-reserva (48 h). O servidor decide quando expira; aqui só mostramos o tempo e,
 * ao chegar a zero, recarregamos a página para ela refletir o estado real ("expirada").
 */
export function ContagemRegressiva({ ate }: { ate: string }) {
  const router = useRouter();
  const fim = new Date(ate).getTime();
  const [agora, setAgora] = useState<number | null>(null);

  useEffect(() => {
    const atualizar = () => setAgora(Date.now());
    const primeiro = setTimeout(atualizar, 0);
    const intervalo = setInterval(atualizar, 1000);
    return () => {
      clearTimeout(primeiro);
      clearInterval(intervalo);
    };
  }, []);

  const falta = agora === null ? null : fim - agora;
  const acabou = falta !== null && falta <= 0;

  useEffect(() => {
    if (acabou) router.refresh();
  }, [acabou, router]);

  if (falta === null) return <span>calculando...</span>;
  if (acabou) return <strong role="status">Pré-reserva expirada</strong>;
  // `role=timer` não é anunciado a cada segundo (aria-live off por padrão).
  return (
    <strong role="timer" className="tabular-nums">
      {restante(falta)}
    </strong>
  );
}
