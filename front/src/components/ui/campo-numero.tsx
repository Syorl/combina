'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Icone } from './icones';

export interface PropsCampoNumero {
  id?: string;
  name?: string;
  rotulo?: string;
  ajuda?: string;
  value?: number | string;
  defaultValue?: number | string;
  min?: number;
  max?: number;
  step?: number;
  required?: boolean;
  disabled?: boolean;
  erro?: boolean;
  placeholder?: string;
  sufixo?: string;
  botoes?: boolean;
  onChange?: (valor: string) => void;
  className?: string;
  'aria-label'?: string;
  'aria-describedby'?: string;
}

export function CampoNumero({
  id,
  name,
  rotulo,
  ajuda,
  value,
  defaultValue = '',
  min,
  max,
  step = 1,
  required,
  disabled,
  erro,
  placeholder,
  sufixo,
  botoes = true,
  onChange,
  className = '',
  'aria-label': ariaLabel,
  'aria-describedby': ariaDescribedBy,
}: PropsCampoNumero) {
  const idGerado = useId();
  const idInput = id ?? `campo-num-${idGerado}`;
  const nomeCampo = name ?? (rotulo ? id : undefined);
  const inputRef = useRef<HTMLInputElement>(null);

  const controlado = value !== undefined;
  const [valorInterno, setValorInterno] = useState<string>(() =>
    defaultValue !== undefined && defaultValue !== null
      ? String(defaultValue)
      : '',
  );
  const valorAtual = controlado ? String(value ?? '') : valorInterno;

  // Suporte à restauração de rascunho (`src/lib/rascunho.ts`).
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const aoRestaurar = () => {
      if (document.activeElement === inputRef.current) return;
      if (inputRef.current && inputRef.current.value.trim() !== '') return;
      const novo = el.value;
      if (!novo) return;
      if (!controlado) setValorInterno(novo);
      onChange?.(novo);
    };
    el.addEventListener('input', aoRestaurar);
    return () => el.removeEventListener('input', aoRestaurar);
  }, [controlado, onChange]);

  function limitar(num: number): number {
    let n = num;
    if (min !== undefined && n < min) n = min;
    if (max !== undefined && n > max) n = max;
    return n;
  }

  function emitir(novo: string, dispararInput = false) {
    if (!controlado) setValorInterno(novo);
    if (dispararInput && inputRef.current) {
      const proto = HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(
        inputRef.current,
        novo,
      );
      inputRef.current.dispatchEvent(new Event('input', { bubbles: true }));
    }
    onChange?.(novo);
  }

  function aoDigitar(e: React.ChangeEvent<HTMLInputElement>) {
    const bruto = e.target.value;
    const permitirNegativo = min !== undefined && min < 0;
    const limpo = permitirNegativo
      ? bruto.replace(/(?!^-)[^\d]/g, '')
      : bruto.replace(/\D/g, '');
    emitir(limpo);
  }

  function aoSairDoFoco() {
    if (!valorAtual.trim() || valorAtual === '-') {
      if (required && min !== undefined) {
        emitir(String(min), true);
      } else {
        emitir('');
      }
      return;
    }
    const n = Number(valorAtual);
    if (Number.isNaN(n)) {
      emitir('');
      return;
    }
    emitir(String(limitar(n)), true);
  }

  function alterarPorPasso(direcao: -1 | 1) {
    if (disabled) return;
    const atualNum = valorAtual.trim() === '' ? (min ?? 0) : Number(valorAtual);
    const base = Number.isNaN(atualNum) ? (min ?? 0) : atualNum;
    const proximo =
      valorAtual.trim() === '' && direcao === 1 && min !== undefined
        ? min
        : limitar(base + direcao * step);
    emitir(String(proximo), true);
  }

  const numAtual = valorAtual.trim() === '' ? null : Number(valorAtual);
  const noMinimo =
    disabled || (min !== undefined && numAtual !== null && numAtual <= min);
  const noMaximo =
    disabled || (max !== undefined && numAtual !== null && numAtual >= max);

  const descritores =
    [ariaDescribedBy, ajuda ? `${idInput}-ajuda` : undefined]
      .filter(Boolean)
      .join(' ') || undefined;

  const bloco = (
    <div
      className={`flex min-h-12 w-full items-center gap-1.5 rounded-[12px] border-[1.5px] bg-combina-surface px-2.5 py-1.5 text-base text-combina-dark transition-colors duration-150 ${
        disabled ? 'cursor-not-allowed opacity-60' : ''
      } ${
        erro
          ? 'border-combina-danger-text focus-within:border-combina-danger-text'
          : 'border-combina-border-focus hover:border-combina-primary focus-within:border-combina-primary focus-within:ring-2 focus-within:ring-combina-primary/15'
      } ${className}`}
    >
      {botoes && (
        <button
          type="button"
          tabIndex={-1}
          disabled={noMinimo}
          onClick={() => alterarPorPasso(-1)}
          aria-label="Diminuir valor"
          className="sem-pilula flex size-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full border border-combina-border-base bg-combina-background text-combina-text-subtle transition-colors hover:border-combina-primary/40 hover:bg-combina-primary-light hover:text-combina-primary active:scale-95 disabled:pointer-events-none disabled:opacity-35 sm:size-8 sm:min-h-0 sm:min-w-0"
        >
          <svg
            width={15}
            height={15}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.4}
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M5 12h14" />
          </svg>
        </button>
      )}

      <input
        ref={inputRef}
        id={idInput}
        name={nomeCampo}
        type="text"
        inputMode="numeric"
        role="spinbutton"
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={numAtual ?? undefined}
        aria-invalid={erro || undefined}
        aria-label={ariaLabel}
        aria-describedby={descritores}
        autoComplete="off"
        value={valorAtual}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        onChange={aoDigitar}
        onBlur={aoSairDoFoco}
        onKeyDown={(e) => {
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            alterarPorPasso(1);
          } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            alterarPorPasso(-1);
          }
        }}
        className={`min-h-0 w-full min-w-0 bg-transparent px-2 text-base font-bold text-combina-dark tabular-nums placeholder:font-normal placeholder:text-combina-text-muted focus:outline-none disabled:cursor-not-allowed ${
          botoes ? 'text-center' : 'text-left'
        }`}
      />

      {sufixo && (
        <span className="shrink-0 pr-1 text-xs font-semibold text-combina-text-muted select-none">
          {sufixo}
        </span>
      )}

      {botoes && (
        <button
          type="button"
          tabIndex={-1}
          disabled={noMaximo}
          onClick={() => alterarPorPasso(1)}
          aria-label="Aumentar valor"
          className="sem-pilula flex size-11 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full border border-combina-border-base bg-combina-background text-combina-text-subtle transition-colors hover:border-combina-primary/40 hover:bg-combina-primary-light hover:text-combina-primary active:scale-95 disabled:pointer-events-none disabled:opacity-35 sm:size-8 sm:min-h-0 sm:min-w-0"
        >
          <Icone nome="mais" tamanho={15} />
        </button>
      )}
    </div>
  );

  if (!rotulo && !ajuda) {
    return bloco;
  }

  return (
    <div className="flex flex-col gap-1.5">
      {rotulo && (
        <label
          htmlFor={idInput}
          className="text-sm font-semibold text-combina-dark"
        >
          {rotulo}
        </label>
      )}
      {bloco}
      {ajuda && (
        <p
          id={`${idInput}-ajuda`}
          className="text-[13px] leading-[18px] text-combina-text-muted"
        >
          {ajuda}
        </p>
      )}
    </div>
  );
}
