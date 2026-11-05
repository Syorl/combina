'use client';

import { useState } from 'react';
import { EscolhaOculta } from '@/components/ui/controles';
import { AreaTexto, FormAcao } from '@/components/ui/form-acao';
import { CRITERIOS, type Criterio } from '@/types/dominio';
import type { EstadoForm } from '@/types/auth';
import { DESCRICAO_NOTA, ROTULO_CRITERIO } from './rotulos';

const foco = 'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-combina-primary';

/** Um critério: grupo de 5 botões de opção (setas do teclado trocam a nota); a estrela só é o desenho. */
function Estrelas({ criterio, valor, aoMudar }: { criterio: Criterio; valor: number; aoMudar: (n: number) => void }) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="text-sm font-semibold text-combina-dark">{ROTULO_CRITERIO[criterio]}</legend>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={`flex size-11 cursor-pointer items-center justify-center rounded-lg text-2xl transition-transform ${foco} ${n <= valor ? 'text-combina-primary' : 'text-combina-border-focus'}`}>
            <EscolhaOculta tipo="radio" name={criterio} value={n} required checked={valor === n} onChange={() => aoMudar(n)} className="sr-only" />
            <span aria-hidden="true">★</span>
            <span className="sr-only">{n} de 5, {DESCRICAO_NOTA[n]}</span>
          </label>
        ))}
        <span aria-live="polite" className="ml-2 text-sm text-combina-text-muted">{valor ? DESCRICAO_NOTA[valor] : 'Escolha uma nota'}</span>
      </div>
    </fieldset>
  );
}

export function FormAvaliacao({ acao, aviso }: { acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>; aviso: string }) {
  const [notas, setNotas] = useState<Record<Criterio, number>>({ qualidade: 0, pontualidade: 0, comunicacao: 0, cumpriuProposta: 0, custoBeneficio: 0 });
  return (
    <FormAcao acao={acao} enviar="Enviar avaliação">
      {(estado) => (
        <>
          <p className="rounded-xl bg-combina-info-bg p-3 text-sm text-combina-info-text">{aviso}</p>
          {CRITERIOS.map((c) => (
            <Estrelas key={c} criterio={c} valor={notas[c] || Number(estado.campos?.[c] ?? 0)} aoMudar={(n) => setNotas((v) => ({ ...v, [c]: n }))} />
          ))}
          <AreaTexto id="comentario" rotulo="Comentário (opcional)" maxLength={1000} defaultValue={estado.campos?.comentario} />
        </>
      )}
    </FormAcao>
  );
}
