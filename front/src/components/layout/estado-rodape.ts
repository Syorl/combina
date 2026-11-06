'use client';

import { useEffect, useSyncExternalStore } from 'react';

/**
 * Estado do rodapé do celular, compartilhado entre a barra inferior, a barra da sacola e a ação principal fixa:
 * - `barraOculta`: a barra inferior saiu de cena ao rolar para baixo (a sacola desce junto);
 * - `acoesFixas`: quantas telas montaram uma ação principal fixa (a sacola some para não disputar o polegar).
 */
interface Estado {
  barraOculta: boolean;
  acoesFixas: number;
}

let estado: Estado = { barraOculta: false, acoesFixas: 0 };
const INICIAL: Estado = estado;
const ouvintes = new Set<() => void>();

function mudar(parcial: Partial<Estado>) {
  const novo = { ...estado, ...parcial };
  if (novo.barraOculta === estado.barraOculta && novo.acoesFixas === estado.acoesFixas) return;
  estado = novo;
  ouvintes.forEach((o) => o());
}

export const ocultarBarra = (oculta: boolean) => mudar({ barraOculta: oculta });

export function useRodape(): Estado {
  return useSyncExternalStore(
    (o) => {
      ouvintes.add(o);
      return () => void ouvintes.delete(o);
    },
    () => estado,
    () => INICIAL,
  );
}

/** Registra uma ação principal fixa enquanto o componente estiver montado. */
export function useRegistrarAcaoFixa(ativa = true) {
  useEffect(() => {
    if (!ativa) return;
    mudar({ acoesFixas: estado.acoesFixas + 1, barraOculta: false });
    return () => mudar({ acoesFixas: Math.max(0, estado.acoesFixas - 1) });
  }, [ativa]);
}

const LIMIAR = 8; // px de rolagem antes de decidir a direção (evita tremer com o dedo parado)

/** Esconde a barra ao rolar para baixo e mostra ao rolar para cima (ou perto do topo). */
export function useOcultarAoRolar() {
  useEffect(() => {
    let ultimo = window.scrollY;
    let quadro = 0;
    const aoRolar = () => {
      if (quadro) return;
      quadro = requestAnimationFrame(() => {
        quadro = 0;
        const y = window.scrollY;
        const delta = y - ultimo;
        if (Math.abs(delta) < LIMIAR) return;
        // Perto do topo ou do fim da página, a barra sempre volta (no fim não há mais para onde rolar).
        const noFim = window.innerHeight + y >= document.documentElement.scrollHeight - 4;
        ocultarBarra(delta > 0 && y > 64 && !noFim);
        ultimo = y;
      });
    };
    window.addEventListener('scroll', aoRolar, { passive: true });
    return () => {
      window.removeEventListener('scroll', aoRolar);
      cancelAnimationFrame(quadro);
      ocultarBarra(false);
    };
  }, []);
}
