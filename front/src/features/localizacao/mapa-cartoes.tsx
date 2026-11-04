'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { Dica } from '@/components/ui/dica';
import { Carrossel } from '@/components/ui/carrossel';
import { IlustracaoCategoria } from '@/components/ui/ilustracoes';
import { vibrar } from '@/lib/vibrar';
import type { Categoria } from '@/types/dominio';
import { MapaCarregavel } from './mapa-carregavel';
import type { PontoMapa } from './mapa';

export interface CartaoMapa {
  id: string;
  nome: string;
  local: string;
  nota: string;
  distancia: string | null;
  href: string;
  foto: { url: string; alt: string } | null;
  categoria: Categoria;
  /** Índice, em `pontos`, da cidade onde o fornecedor está. */
  pontoIndice: number;
}

/**
 * Busca em modo mapa: o mapa ocupa a tela (no celular, quase toda) e os cartões deslizam embaixo.
 * Escolher um cartão centraliza o marcador da cidade; tocar num marcador leva ao primeiro cartão daquela cidade.
 * Os mesmos fornecedores continuam disponíveis em texto no modo lista.
 */
export function MapaComCartoes({ pontos, cartoes, descricao }: { pontos: PontoMapa[]; cartoes: CartaoMapa[]; descricao: string }) {
  const [ativo, setAtivo] = useState(0);
  const itens = useRef<Array<HTMLLIElement | null>>([]);
  const rolar = (i: number) =>
    itens.current[i]?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', inline: 'center', block: 'nearest' });

  return (
    <div className="flex flex-col gap-3">
      <Dica id="mapa" titulo="Toque num marcador">O cartão do fornecedor daquela cidade aparece embaixo. Deslize os cartões para ver os outros.</Dica>
    <div className="relative h-[calc(100dvh-14rem)] min-h-[420px] md:h-[620px]">
      <MapaCarregavel
        pontos={pontos}
        descricao={descricao}
        classe="h-full"
        selecionado={cartoes[ativo]?.pontoIndice}
        aoSelecionar={(pontoIndice) => {
          const i = cartoes.findIndex((c) => c.pontoIndice === pontoIndice);
          if (i >= 0) {
            setAtivo(i);
            rolar(i);
            vibrar(10);
          }
        }}
      />
      <Carrossel rotulo="Fornecedores no mapa" classe="absolute inset-x-0 bottom-0 z-[500]" classeLista="gap-3 p-3 pb-4" degrade={false}>
        {cartoes.map((c, i) => (
          <li
            key={c.id}
            ref={(el) => {
              itens.current[i] = el;
            }}
            className={`flex w-[78%] max-w-xs flex-col overflow-hidden rounded-2xl bg-combina-surface shadow-dropdown transition-shadow ${i === ativo ? 'shadow-marca ring-2 ring-combina-primary' : ''}`}
          >
            <button
              type="button"
              aria-pressed={i === ativo}
              onClick={() => {
                setAtivo(i);
                vibrar(10);
              }}
              className="sem-pilula flex items-center gap-3 p-3 text-left"
            >
              <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-combina-primary-light">
                {c.foto ? (
                  // eslint-disable-next-line @next/next/no-img-element -- rota própria já otimizada pela API
                  <img src={c.foto.url} alt={c.foto.alt} width={64} height={64} loading="lazy" className="size-16 object-cover" />
                ) : (
                  <IlustracaoCategoria categoria={c.categoria} className="size-12" />
                )}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-extrabold">{c.nome}</span>
                <span className="block truncate text-xs text-combina-text-muted">{c.local}</span>
                <span className="text-xs font-bold">{c.nota}{c.distancia ? ` · ${c.distancia}` : ''}</span>
              </span>
            </button>
            <Link href={c.href} className="flex min-h-11 items-center justify-center border-t border-combina-border-light text-sm font-bold text-combina-primary-dark">
              Ver detalhes
            </Link>
          </li>
        ))}
      </Carrossel>
    </div>
    </div>
  );
}
