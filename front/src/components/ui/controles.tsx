'use client';

import type { InputHTMLAttributes, ReactNode } from 'react';
import { Icone } from './icones';

export interface PropsCaixaMarcar
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  rotulo?: ReactNode;
  descricao?: ReactNode;
  wrapperClassName?: string;
}

/**
 * Checkbox com visual próprio do Combina (terracota, cantos suaves e check em SVG).
 * Mantém `<input type="checkbox" className="peer sr-only">` para acessibilidade,
 * validação nativa (`required` / `validity.valueMissing`) e envio em FormData.
 */
export function CaixaMarcar({
  rotulo,
  descricao,
  className = '',
  wrapperClassName = '',
  disabled,
  ...rest
}: PropsCaixaMarcar) {
  const controle = (
    <span
      className={`relative inline-flex size-5 shrink-0 items-center justify-center ${className}`}
    >
      <input
        type="checkbox"
        disabled={disabled}
        className="peer absolute inset-0 z-10 m-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        {...rest}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none flex size-5 items-center justify-center rounded-[6px] border-2 border-combina-text-muted/55 bg-combina-surface text-transparent transition-all duration-150 peer-checked:border-combina-primary peer-checked:bg-combina-primary peer-checked:text-combina-on-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-combina-primary peer-disabled:opacity-50"
      >
        <Icone nome="check" tamanho={13} />
      </span>
    </span>
  );

  if (!rotulo && !descricao) {
    return controle;
  }

  return (
    <label
      className={`group inline-flex cursor-pointer items-start gap-2.5 text-sm text-combina-dark select-none ${
        disabled ? 'cursor-not-allowed opacity-60' : ''
      } ${wrapperClassName}`}
    >
      <span className="mt-0.5">{controle}</span>
      <span className="min-w-0 flex-1">
        {rotulo && (
          <span className="block font-medium text-combina-dark">
            {rotulo}
          </span>
        )}
        {descricao && (
          <span className="mt-0.5 block text-xs text-combina-text-muted">
            {descricao}
          </span>
        )}
      </span>
    </label>
  );
}

export interface PropsBotaoRadio
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  rotulo?: ReactNode;
  descricao?: ReactNode;
  wrapperClassName?: string;
}

/**
 * Botão de opção (radio) com visual próprio do Combina.
 */
export function BotaoRadio({
  rotulo,
  descricao,
  className = '',
  wrapperClassName = '',
  disabled,
  ...rest
}: PropsBotaoRadio) {
  const controle = (
    <span
      className={`relative inline-flex size-5 shrink-0 items-center justify-center ${className}`}
    >
      <input
        type="radio"
        disabled={disabled}
        className="peer absolute inset-0 z-10 m-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        {...rest}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none flex size-5 items-center justify-center rounded-full border-[1.5px] border-combina-border-focus bg-combina-surface transition-all duration-150 peer-checked:border-[6px] peer-checked:border-combina-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-combina-primary peer-disabled:opacity-50"
      />
    </span>
  );

  if (!rotulo && !descricao) {
    return controle;
  }

  return (
    <label
      className={`group inline-flex cursor-pointer items-start gap-2.5 text-sm text-combina-dark select-none ${
        disabled ? 'cursor-not-allowed opacity-60' : ''
      } ${wrapperClassName}`}
    >
      <span className="mt-0.5">{controle}</span>
      <span className="min-w-0 flex-1">
        {rotulo && (
          <span className="block font-medium text-combina-dark">{rotulo}</span>
        )}
        {descricao && (
          <span className="mt-0.5 block text-xs text-combina-text-muted">
            {descricao}
          </span>
        )}
      </span>
    </label>
  );
}

export interface PropsEscolhaOculta
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  tipo?: 'radio' | 'checkbox';
}

/**
 * Input de escolha oculto (`sr-only`) para cartões/pílulas/estrelas customizados.
 */
export function EscolhaOculta({
  tipo = 'radio',
  className = 'peer sr-only',
  ...rest
}: PropsEscolhaOculta) {
  return <input type={tipo} className={className} {...rest} />;
}

export interface PropsInterruptor
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  rotulo?: ReactNode;
  descricao?: ReactNode;
}

/**
 * Interruptor (switch) no estilo do Combina.
 */
export function Interruptor({
  rotulo,
  descricao,
  disabled,
  className = '',
  ...rest
}: PropsInterruptor) {
  const switchEl = (
    <span
      className={`relative inline-flex h-6 w-11 shrink-0 items-center ${className}`}
    >
      <input
        type="checkbox"
        role="switch"
        disabled={disabled}
        className="peer absolute inset-0 z-10 m-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        {...rest}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none h-6 w-11 rounded-full bg-combina-border-focus transition-colors duration-200 peer-checked:bg-combina-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-combina-primary peer-disabled:opacity-50"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform duration-200 peer-checked:translate-x-5"
      />
    </span>
  );

  if (!rotulo && !descricao) {
    return switchEl;
  }

  return (
    <label
      className={`flex cursor-pointer items-center justify-between gap-4 select-none ${
        disabled ? 'cursor-not-allowed opacity-60' : ''
      }`}
    >
      <span className="min-w-0 flex-1">
        {rotulo && (
          <span className="block text-sm font-bold text-combina-dark">
            {rotulo}
          </span>
        )}
        {descricao && (
          <span className="mt-0.5 block text-xs text-combina-text-muted">
            {descricao}
          </span>
        )}
      </span>
      {switchEl}
    </label>
  );
}
