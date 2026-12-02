'use client';

import { useEffect, useRef } from 'react';
import type { AnexoMensagemChat } from '@/types/dominio';
import { Icone } from '@/components/ui/icones';
import { urlAnexo } from './util-anexos';
import { useVoltarFecha } from '@/components/ui/voltar-fecha';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';
const botaoRedondo = `flex size-11 items-center justify-center rounded-full bg-white text-combina-dark shadow-dropdown hover:bg-combina-background ${foco}`;

interface PropsVisualizadorFoto {
  solicitacaoId: string;
  fotos: AnexoMensagemChat[];
  indiceAtual: number | null;
  aoFechar: () => void;
  aoTrocarIndice: (novoIndice: number) => void;
}

export function VisualizadorFoto({
  solicitacaoId,
  fotos,
  indiceAtual,
  aoFechar,
  aoTrocarIndice,
}: PropsVisualizadorFoto) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const total = fotos.length;
  const aberto = indiceAtual !== null && total > 0;
  // Voltar do aparelho fecha a foto em vez de sair da conversa.
  useVoltarFecha(aberto, aoFechar);

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (aberto && !d.open) {
      d.showModal();
    } else if (!aberto && d.open) {
      d.close();
    }
  }, [aberto]);

  if (!aberto || indiceAtual === null) return null;

  const foto = fotos[indiceAtual];
  if (!foto) return null;

  const ir = (delta: number) => {
    aoTrocarIndice((indiceAtual + delta + total) % total);
  };

  return (
    <dialog
      ref={dialogo}
      aria-label="Foto ampliada da conversa"
      onClose={aoFechar}
      onCancel={(e) => {
        e.preventDefault();
        aoFechar();
      }}
      onClick={(e) => {
        if (e.target === dialogo.current) aoFechar();
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight' && total > 1) ir(1);
        if (e.key === 'ArrowLeft' && total > 1) ir(-1);
      }}
      className="galeria m-auto max-h-[92vh] w-[min(96vw,1000px)] rounded-3xl bg-combina-dark p-0 text-white backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      <figure className="relative flex flex-col">
        <div className="flex min-h-[300px] max-h-[78vh] items-center justify-center bg-black/40">
          {/* eslint-disable-next-line @next/next/no-img-element -- rota do BFF com token protegido */}
          <img
            src={urlAnexo(solicitacaoId, foto.id)}
            alt={foto.nome}
            className="max-h-[78vh] w-full rounded-t-3xl object-contain"
          />
        </div>
        <figcaption className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 text-sm">
          <span className="truncate font-medium">{foto.nome}</span>
          <span className="text-white/70">
            {indiceAtual + 1} de {total}
          </span>
        </figcaption>
        <button
          type="button"
          onClick={aoFechar}
          aria-label="Fechar visualização da foto"
          className={`${botaoRedondo} absolute right-3 top-3`}
        >
          <Icone nome="fechar" tamanho={20} />
        </button>
        {total > 1 ? (
          <>
            <button
              type="button"
              onClick={() => ir(-1)}
              aria-label="Foto anterior"
              className={`${botaoRedondo} absolute left-3 top-1/2 -translate-y-1/2`}
            >
              <Icone nome="setaEsquerda" tamanho={20} />
            </button>
            <button
              type="button"
              onClick={() => ir(1)}
              aria-label="Próxima foto"
              className={`${botaoRedondo} absolute right-3 top-1/2 -translate-y-1/2`}
            >
              <Icone nome="seta" tamanho={20} />
            </button>
          </>
        ) : null}
      </figure>
    </dialog>
  );
}
