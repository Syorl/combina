'use client';

import {
  type ChangeEvent,
  type DragEvent,
  type InputHTMLAttributes,
  type ReactNode,
  useId,
  useRef,
  useState,
} from 'react';
import { Icone } from './icones';

export interface PropsBotaoArquivo
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  rotulo?: ReactNode;
  icone?: ReactNode;
  variante?: 'secundario' | 'primario' | 'fantasma';
  className?: string;
}

/**
 * Botão/área estilizada de escolha de arquivo (substitui `<input type="file">` nativo).
 * Suporta clique, teclado e soltar arquivo sobre o botão.
 */
export function BotaoArquivo({
  id,
  rotulo = 'Escolher arquivo',
  onChange,
  icone,
  variante = 'secundario',
  disabled,
  className = '',
  ...rest
}: PropsBotaoArquivo) {
  const idGerado = useId();
  const idInput = id ?? `arq-${idGerado}`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [arrastando, setArrastando] = useState(false);

  function aoSoltar(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setArrastando(false);
    if (disabled) return;
    const arquivos = e.dataTransfer?.files;
    if (!arquivos || arquivos.length === 0 || !inputRef.current) return;
    try {
      const dt = new DataTransfer();
      for (const f of Array.from(arquivos)) dt.items.add(f);
      inputRef.current.files = dt.files;
      inputRef.current.dispatchEvent(new Event('change', { bubbles: true }));
    } catch {
      onChange?.({
        target: Object.assign(inputRef.current, { files: arquivos }),
      } as ChangeEvent<HTMLInputElement>);
    }
  }

  const classesVariante =
    variante === 'primario'
      ? 'bg-combina-primary font-bold text-white shadow-card hover:bg-combina-primary-hover'
      : variante === 'fantasma'
        ? 'border border-transparent bg-transparent font-semibold text-combina-text-muted hover:bg-combina-background hover:text-combina-dark'
        : 'border-[1.5px] border-combina-border-focus bg-combina-surface font-semibold text-combina-dark hover:border-combina-primary hover:bg-combina-primary-light/40';

  return (
    <label
      htmlFor={idInput}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setArrastando(true);
      }}
      onDragLeave={() => setArrastando(false)}
      onDrop={aoSoltar}
      className={`inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-4 py-2 text-sm transition-all select-none focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-combina-primary ${classesVariante} ${
        arrastando
          ? 'border-combina-primary bg-combina-primary-light ring-2 ring-combina-primary/25'
          : ''
      } ${disabled ? 'pointer-events-none cursor-not-allowed opacity-50' : ''} ${className}`}
    >
      {icone ?? <Icone nome="camera" tamanho={16} className="text-combina-primary" />}
      <span>{rotulo}</span>
      <input
        ref={inputRef}
        id={idInput}
        type="file"
        disabled={disabled}
        onChange={onChange}
        className="sr-only"
        {...rest}
      />
    </label>
  );
}

export interface PropsZonaArquivo
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  titulo?: ReactNode;
  subtitulo?: ReactNode;
  icone?: ReactNode;
  className?: string;
}

/**
 * Área de arrastar e soltar / escolher arquivo no estilo do Combina.
 */
export function ZonaArquivo({
  id,
  titulo = 'Clique ou arraste um arquivo aqui',
  subtitulo = 'JPEG, PNG ou WebP',
  icone,
  onChange,
  disabled,
  className = '',
  ...rest
}: PropsZonaArquivo) {
  const idGerado = useId();
  const idInput = id ?? `zona-arq-${idGerado}`;
  const inputRef = useRef<HTMLInputElement>(null);
  const [arrastando, setArrastando] = useState(false);

  function aoSoltar(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setArrastando(false);
    if (disabled) return;
    const arquivos = e.dataTransfer?.files;
    if (!arquivos || arquivos.length === 0 || !inputRef.current) return;
    try {
      const dt = new DataTransfer();
      for (const f of Array.from(arquivos)) dt.items.add(f);
      inputRef.current.files = dt.files;
      inputRef.current.dispatchEvent(new Event('change', { bubbles: true }));
    } catch {
      onChange?.({
        target: Object.assign(inputRef.current, { files: arquivos }),
      } as ChangeEvent<HTMLInputElement>);
    }
  }

  return (
    <label
      htmlFor={idInput}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setArrastando(true);
      }}
      onDragLeave={() => setArrastando(false)}
      onDrop={aoSoltar}
      className={`group flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed p-5 text-center transition-all select-none focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-combina-primary ${
        arrastando
          ? 'scale-[0.995] border-combina-primary bg-combina-primary-light/60'
          : 'border-combina-border-focus bg-combina-background/60 hover:border-combina-primary hover:bg-combina-primary-light/30'
      } ${disabled ? 'pointer-events-none cursor-not-allowed opacity-55' : ''} ${className}`}
    >
      <span className="flex size-10 items-center justify-center rounded-2xl bg-combina-primary-light text-combina-primary transition-transform duration-150 group-hover:scale-105">
        {icone ?? <Icone nome="camera" tamanho={20} />}
      </span>
      <div>
        <p className="text-sm font-bold text-combina-dark">{titulo}</p>
        {subtitulo && (
          <p className="mt-0.5 text-xs text-combina-text-muted">{subtitulo}</p>
        )}
      </div>
      <input
        ref={inputRef}
        id={idInput}
        type="file"
        disabled={disabled}
        onChange={onChange}
        className="sr-only"
        {...rest}
      />
    </label>
  );
}
