'use client';

import { Icone } from '@/components/ui/icones';
import { formatarTamanho, MAX_ANEXOS } from './util-anexos';

export interface ItemAnexoPendente {
  id: string;
  arquivo: File;
  tipo: 'IMAGEM' | 'PDF';
  previaUrl?: string;
}

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

interface PropsPreviaEnvio {
  itens: ItemAnexoPendente[];
  aoRemover: (id: string) => void;
  progresso: number | null;
  desabilitado?: boolean;
}

export function PreviaEnvio({ itens, aoRemover, progresso, desabilitado }: PropsPreviaEnvio) {
  if (itens.length === 0) return null;

  return (
    <div
      className="flex flex-col gap-2 rounded-2xl border border-combina-border-focus bg-combina-background/70 p-3"
      role="region"
      aria-label="Arquivos anexados para envio"
    >
      <div className="flex items-center justify-between text-xs font-semibold text-combina-text-muted">
        <span>
          Anexos ({itens.length} de {MAX_ANEXOS})
        </span>
        {progresso !== null ? (
          <span className="font-bold text-combina-primary">Enviando {progresso}%</span>
        ) : null}
      </div>

      {progresso !== null ? (
        <div
          role="progressbar"
          aria-valuenow={progresso}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progresso do envio dos arquivos"
          className="h-1.5 w-full overflow-hidden rounded-full bg-combina-border-base"
        >
          <div
            className="h-full bg-combina-primary transition-all duration-150"
            style={{ width: `${Math.min(100, Math.max(0, progresso))}%` }}
          />
        </div>
      ) : null}

      <ul className="flex flex-wrap gap-2">
        {itens.map((item) => (
          <li
            key={item.id}
            className="relative flex items-center gap-2 rounded-xl border border-combina-border-focus bg-combina-surface p-1.5 pr-2.5 shadow-sm"
          >
            {item.tipo === 'IMAGEM' && item.previaUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- prévia local do navegador (blob)
              <img
                src={item.previaUrl}
                alt={item.arquivo.name}
                className="size-10 rounded-lg object-cover"
              />
            ) : (
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-combina-primary-light text-combina-primary">
                <Icone nome="documento" tamanho={18} />
              </span>
            )}

            <div className="flex min-w-0 max-w-[140px] sm:max-w-[180px] flex-col">
              <span className="truncate text-xs font-bold text-combina-dark">
                {item.arquivo.name}
              </span>
              <span className="text-[11px] text-combina-text-muted">
                {formatarTamanho(item.arquivo.size)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => aoRemover(item.id)}
              disabled={desabilitado}
              aria-label={`Remover anexo ${item.arquivo.name}`}
              className={`flex size-6 shrink-0 items-center justify-center rounded-full text-combina-text-muted hover:bg-combina-background hover:text-combina-dark disabled:opacity-40 ${foco}`}
            >
              <Icone nome="fechar" tamanho={14} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
