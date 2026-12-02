'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

type Estado = 'parada' | 'carregando' | 'concluindo';

/** Link interno que leva a outra página (mesma origem, sem nova aba, sem download, sem só trocar a âncora). */
function ehNavegacaoInterna(evento: MouseEvent): boolean {
  if (evento.defaultPrevented || evento.button !== 0 || evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return false;
  const ancora = (evento.target as Element | null)?.closest?.('a[href]');
  if (!(ancora instanceof HTMLAnchorElement)) return false;
  if ((ancora.target && ancora.target !== '_self') || ancora.hasAttribute('download')) return false;
  const destino = new URL(ancora.href, location.href);
  if (destino.origin !== location.origin) return false;
  return destino.pathname !== location.pathname || destino.search !== location.search;
}

/**
 * Barra fina no topo que aparece no clique de um link interno e some quando a nova página chega. O site roda longe
 * do usuário (servidores grátis nos EUA): sem ela, o toque parece não ter funcionado enquanto a página carrega.
 */
export function BarraNavegacao() {
  const caminho = usePathname();
  const busca = useSearchParams().toString();
  const [estado, setEstado] = useState<Estado>('parada');
  const limite = useRef<number | undefined>(undefined);

  useEffect(() => {
    const aoClicar = (e: MouseEvent) => {
      if (!ehNavegacaoInterna(e)) return;
      setEstado('carregando');
      window.clearTimeout(limite.current);
      // Rede caiu ou a navegação foi cancelada: a barra não fica presa na tela.
      limite.current = window.setTimeout(() => setEstado('parada'), 15000);
    };
    document.addEventListener('click', aoClicar, true);
    return () => document.removeEventListener('click', aoClicar, true);
  }, []);

  // A nova página chegou (rota mudou): completa a barra. Ajuste de estado no render, sem efeito em cascata.
  const rota = `${caminho}?${busca}`;
  const [rotaAnterior, setRotaAnterior] = useState(rota);
  if (rota !== rotaAnterior) {
    setRotaAnterior(rota);
    if (estado === 'carregando') setEstado('concluindo');
  }

  // Depois de completar, some.
  useEffect(() => {
    if (estado !== 'concluindo') return;
    window.clearTimeout(limite.current);
    const t = window.setTimeout(() => setEstado('parada'), 350);
    return () => window.clearTimeout(t);
  }, [estado]);

  return <div aria-hidden="true" className="barra-navegacao" data-estado={estado} />;
}
