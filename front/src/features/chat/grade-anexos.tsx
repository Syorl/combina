'use client';

import { useMemo, useState } from 'react';
import type { AnexoMensagemChat } from '@/types/dominio';
import { Icone } from '@/components/ui/icones';
import { formatarTamanho, urlAnexo } from './util-anexos';
import { VisualizadorFoto } from './visualizador-foto';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

interface PropsGradeAnexos {
  solicitacaoId: string;
  anexos: AnexoMensagemChat[];
  minha: boolean;
}

export function GradeAnexos({ solicitacaoId, anexos, minha }: PropsGradeAnexos) {
  const [fotoAmpliadaIndex, setFotoAmpliadaIndex] = useState<number | null>(null);

  const fotos = useMemo(() => anexos.filter((a) => a.tipo === 'IMAGEM'), [anexos]);
  const pdfs = useMemo(() => anexos.filter((a) => a.tipo === 'PDF'), [anexos]);

  const classeGridFotos = useMemo(() => {
    switch (fotos.length) {
      case 1:
        return 'grid grid-cols-1 max-w-[280px]';
      case 2:
        return 'grid grid-cols-2 gap-1.5 max-w-[320px]';
      case 3:
        return 'grid grid-cols-3 gap-1.5 max-w-[340px]';
      case 4:
      default:
        return 'grid grid-cols-2 gap-1.5 max-w-[320px]';
    }
  }, [fotos.length]);

  return (
    <div className="flex flex-col gap-2">
      {fotos.length > 0 ? (
        <div className={classeGridFotos} role="group" aria-label="Fotos anexadas">
          {fotos.map((f, i) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFotoAmpliadaIndex(i)}
              aria-label={`Ampliar foto ${f.nome}`}
              className={`group relative overflow-hidden rounded-xl bg-black/10 transition-transform active:scale-[0.98] ${foco} ${
                fotos.length === 1 ? 'aspect-[4/3] w-full' : 'aspect-square w-full'
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- miniatura segura pelo BFF */}
              <img
                src={urlAnexo(solicitacaoId, f.id, true)}
                alt={f.nome}
                width={f.largura ?? 320}
                height={f.altura ?? 320}
                loading="lazy"
                onError={(e) => {
                  // Fallback se a API ainda não tiver processado miniatura separada
                  const img = e.currentTarget;
                  const fallback = urlAnexo(solicitacaoId, f.id, false);
                  if (img.src !== fallback) img.src = fallback;
                }}
                className="size-full object-cover transition-opacity duration-150 group-hover:opacity-90"
              />
              <span className="sr-only">Clique para ampliar</span>
            </button>
          ))}
        </div>
      ) : null}

      {pdfs.length > 0 ? (
        <div className="flex flex-col gap-1.5" role="group" aria-label="Arquivos anexados">
          {pdfs.map((p) => {
            const href = urlAnexo(solicitacaoId, p.id);
            return (
              <a
                key={p.id}
                href={href}
                download={p.nome}
                target="_blank"
                rel="noopener noreferrer"
                title={`Baixar ${p.nome} (${formatarTamanho(p.tamanho)})`}
                aria-label={`Baixar arquivo PDF ${p.nome}, tamanho ${formatarTamanho(p.tamanho)}`}
                className={`flex items-center gap-3 rounded-2xl border p-2.5 transition-all ${foco} ${
                  minha
                    ? 'border-white/25 bg-white/15 text-white hover:bg-white/25'
                    : 'border-combina-border-focus bg-combina-background/80 text-combina-dark hover:border-combina-primary hover:bg-combina-primary-light/30'
                }`}
              >
                <span
                  className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${
                    minha ? 'bg-white/20 text-white' : 'bg-combina-primary-light text-combina-primary'
                  }`}
                >
                  <Icone nome="documento" tamanho={20} />
                </span>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-xs font-bold leading-tight">{p.nome}</span>
                  <span
                    className={`mt-0.5 text-[11px] ${minha ? 'text-white/80' : 'text-combina-text-muted'}`}
                  >
                    PDF · {formatarTamanho(p.tamanho)}
                  </span>
                </div>
                <span
                  className={`flex size-8 shrink-0 items-center justify-center rounded-full transition-transform group-hover:translate-y-0.5 ${
                    minha ? 'text-white/90' : 'text-combina-text-muted'
                  }`}
                  aria-hidden="true"
                >
                  <Icone nome="download" tamanho={16} />
                </span>
              </a>
            );
          })}
        </div>
      ) : null}

      {fotos.length > 0 ? (
        <VisualizadorFoto
          solicitacaoId={solicitacaoId}
          fotos={fotos}
          indiceAtual={fotoAmpliadaIndex}
          aoFechar={() => setFotoAmpliadaIndex(null)}
          aoTrocarIndice={setFotoAmpliadaIndex}
        />
      ) : null}
    </div>
  );
}
