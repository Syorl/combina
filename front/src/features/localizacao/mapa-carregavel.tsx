'use client';

import dynamic from 'next/dynamic';
import type { PontoMapa } from './mapa';

/** O Leaflet (e o CSS dele) só vão para o navegador nas telas que renderizam este componente. */
const Mapa = dynamic(() => import('./mapa'), {
  ssr: false,
  loading: () => <div role="status" className="flex h-72 w-full items-center justify-center rounded-2xl bg-combina-border-light text-sm text-combina-text-muted md:h-96">Carregando mapa...</div>,
});

/** O mapa é complementar: quem usa a tela deve ter a mesma informação em texto ao lado (ver `descricao`). */
export function MapaCarregavel(props: { pontos: PontoMapa[]; descricao: string; selecionado?: number; aoSelecionar?: (indice: number) => void; classe?: string }) {
  if (props.pontos.length === 0) return null;
  return <Mapa {...props} />;
}
