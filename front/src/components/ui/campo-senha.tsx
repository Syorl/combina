'use client';

import { useState } from 'react';
import { classeCampo } from './campos';
import { Icone } from './icones';

/** Campo de senha com botão de mostrar/ocultar (o valor continua sendo só da pessoa; o botão não envia nada). */
export function CampoSenha({ rotulo, id, ajuda, ...props }: { rotulo: string; id: string; ajuda?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'id' | 'name'>) {
  const [visivel, setVisivel] = useState(false);
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-combina-dark">{rotulo}</label>
      <div className="relative">
        <input id={id} name={id} type={visivel ? 'text' : 'password'} aria-describedby={ajuda ? `${id}-ajuda` : undefined} className={`${classeCampo} pr-12`} {...props} />
        <button
          type="button"
          onClick={() => setVisivel((v) => !v)}
          aria-label={visivel ? 'Ocultar a senha' : 'Mostrar a senha'}
          aria-pressed={visivel}
          className="sem-pilula absolute right-1 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-combina-text-muted hover:text-combina-dark focus-visible:outline-2 focus-visible:outline-combina-primary"
        >
          <Icone nome="olho" tamanho={18} />
        </button>
      </div>
      {ajuda ? <p id={`${id}-ajuda`} className="text-[13px] leading-[18px] text-combina-text-muted">{ajuda}</p> : null}
    </div>
  );
}
