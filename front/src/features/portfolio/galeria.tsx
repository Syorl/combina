'use client';

import { useEffect, useRef, useState } from 'react';
import type { FotoPublica } from '@/types/dominio';
import { Carrossel } from '@/components/ui/carrossel';
import { Icone } from '@/components/ui/icones';
import { useVoltarFecha } from '@/components/ui/voltar-fecha';
import { CoracaoMoodboard, type ContextoMoodboard } from '@/features/moodboard/coracao';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';
const botaoRedondo = `flex size-11 items-center justify-center rounded-full bg-white text-combina-dark shadow-dropdown hover:bg-combina-background ${foco}`;

/**
 * Galeria da loja: miniaturas e visualização ampliada num <dialog> modal
 * (foco preso, Esc fecha, setas trocam de foto, a descrição da foto aparece como legenda e como texto alternativo).
 */
export function GaleriaPortfolio({ fotos, moodboard }: { fotos: FotoPublica[]; /** Organizador logado: coração para salvar no moodboard dos eventos. */ moodboard?: ContextoMoodboard }) {
  const [atual, setAtual] = useState<number | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null);
  const origem = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (atual !== null && !d.open) d.showModal();
    if (atual === null && d.open) d.close();
  }, [atual]);

  const total = fotos.length;
  const ir = (delta: number) => setAtual((i) => (i === null ? i : (i + delta + total) % total));
  const abrir = (i: number, e: React.MouseEvent<HTMLElement>) => {
    origem.current = e.currentTarget;
    setAtual(i);
  };
  const fechar = () => {
    setAtual(null);
    origem.current?.focus();
  };
  // Voltar do aparelho fecha a foto ampliada em vez de sair da loja.
  useVoltarFecha(atual !== null, fechar);
  const foto = atual === null ? null : fotos[atual];

  return (
    <>
      <Carrossel rotulo="Fotos do portfólio" classe="-mx-4 md:mx-0" classeLista="px-4 md:grid md:grid-cols-3 md:gap-2 md:overflow-visible md:px-0 lg:grid-cols-4">
        {fotos.map((f, i) => (
          <li key={f.id} className="relative w-[78%] sm:w-[46%] md:w-auto">
            <button type="button" onClick={(e) => abrir(i, e)} aria-label={`Ampliar foto: ${f.descricaoAlt}`} className={`block w-full overflow-hidden rounded-2xl bg-combina-border-light ${foco}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- rota própria, já otimizada pela API */}
              <img src={f.urlMiniatura} alt={f.descricaoAlt} width={f.largura} height={f.altura} loading="lazy" className="aspect-[4/3] w-full object-cover" />
            </button>
            {moodboard ? <CoracaoMoodboard fotoId={f.id} descricao={f.descricaoAlt} contexto={moodboard} /> : null}
          </li>
        ))}
      </Carrossel>

      <dialog
        ref={dialogo}
        aria-label="Foto ampliada"
        onClose={() => setAtual(null)}
        onCancel={(e) => {
          e.preventDefault();
          fechar();
        }}
        onClick={(e) => {
          if (e.target === dialogo.current) fechar();
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') ir(1);
          if (e.key === 'ArrowLeft') ir(-1);
        }}
        className="galeria m-auto max-h-[92vh] w-[min(96vw,1100px)] rounded-3xl bg-combina-dark p-0 text-white"
      >
        {foto ? (
          <figure className="relative flex flex-col">
            {/* eslint-disable-next-line @next/next/no-img-element -- rota própria, já otimizada pela API */}
            <img src={foto.url} alt={foto.descricaoAlt} className="max-h-[78vh] w-full rounded-t-3xl object-contain" />
            <figcaption className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 text-sm">
              <span>{foto.descricaoAlt}</span>
              <span className="text-white/70">{(atual ?? 0) + 1} de {total}{foto.tipoEvento ? ` · ${foto.tipoEvento}` : ''}</span>
            </figcaption>
            <button type="button" onClick={fechar} aria-label="Fechar" className={`${botaoRedondo} absolute right-3 top-3`}>
              <Icone nome="fechar" />
            </button>
            {total > 1 ? (
              <>
                <button type="button" onClick={() => ir(-1)} aria-label="Foto anterior" className={`${botaoRedondo} absolute left-3 top-1/2 -translate-y-1/2`}>
                  <Icone nome="setaEsquerda" />
                </button>
                <button type="button" onClick={() => ir(1)} aria-label="Próxima foto" className={`${botaoRedondo} absolute right-3 top-1/2 -translate-y-1/2`}>
                  <Icone nome="seta" />
                </button>
              </>
            ) : null}
          </figure>
        ) : null}
      </dialog>
    </>
  );
}
