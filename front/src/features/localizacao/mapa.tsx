'use client';

import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useRef } from 'react';

export interface PontoMapa {
  latitude: number;
  longitude: number;
  /** Texto do balão (nome da cidade e, na busca, quantos fornecedores). */
  rotulo: string;
  /** Raio de atendimento em km; quando informado desenha o círculo. */
  raioKm?: number;
  destaque?: boolean;
}

const COR = '#D9381E';

/**
 * Mapa Leaflet com tiles do OpenStreetMap (sem chave de API). Mostra só o CENTRO da cidade e o círculo do raio
 * de atendimento, nunca endereço. Usa marcadores vetoriais (sem imagens de ícone). Este arquivo só é carregado
 * no navegador e só nas telas que têm mapa (via `mapa-carregavel`).
 */
export default function Mapa({ pontos, descricao }: { pontos: PontoMapa[]; descricao: string }) {
  const conteiner = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = conteiner.current;
    if (!el || pontos.length === 0) return;
    const mapa = L.map(el, { scrollWheelZoom: false, attributionControl: true, zoomControl: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 15,
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    }).addTo(mapa);

    const limites = L.latLngBounds([]);
    for (const p of pontos) {
      const centro = L.latLng(p.latitude, p.longitude);
      if (p.raioKm) {
        L.circle(centro, { radius: p.raioKm * 1000, color: COR, weight: 2, fillColor: COR, fillOpacity: 0.12 }).addTo(mapa);
        // Calculado a partir do centro: `circle.getBounds()` exige o mapa já com visão definida (ainda não temos).
        limites.extend(centro.toBounds(p.raioKm * 2000));
      } else {
        limites.extend(centro);
      }
      L.circleMarker(centro, {
        radius: p.destaque ? 9 : 7,
        color: '#ffffff',
        weight: 2,
        fillColor: p.destaque ? '#16181D' : COR,
        fillOpacity: 1,
      })
        .bindPopup(p.rotulo)
        .addTo(mapa);
    }
    mapa.fitBounds(limites, { padding: [24, 24], maxZoom: 12 });
    return () => {
      mapa.remove();
    };
  }, [pontos]);

  return (
    <div
      ref={conteiner}
      role="region"
      aria-label={descricao}
      className="z-0 h-72 w-full overflow-hidden rounded-2xl border border-combina-border-base md:h-96"
    />
  );
}
