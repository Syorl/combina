'use client';

import { AreaTexto, FormAcao } from '@/components/ui/form-acao';
import type { EstadoForm } from '@/types/auth';

const NOTAS = [1, 2, 3, 4, 5] as const;

export function FormAvaliacao({ acao }: { acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm> }) {
  return (
    <FormAcao acao={acao} enviar="Enviar avaliação">
      {(estado) => (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-semibold text-combina-dark">Nota (1 = ruim, 5 = excelente)</legend>
            <div className="flex flex-wrap gap-2">
              {NOTAS.map((n) => (
                <label
                  key={n}
                  className="flex cursor-pointer items-center gap-1 rounded-lg border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base has-[:checked]:border-combina-primary has-[:checked]:bg-combina-primary-light has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-combina-primary"
                >
                  <input type="radio" name="nota" value={n} required defaultChecked={estado.campos?.nota === String(n)} className="size-4" />
                  <span aria-hidden="true">{'★'.repeat(n)}</span>
                  <span className="sr-only">{n} de 5</span>
                  <span aria-hidden="true" className="text-sm">{n}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <AreaTexto id="comentario" rotulo="Comentário (opcional)" maxLength={1000} defaultValue={estado.campos?.comentario} />
        </>
      )}
    </FormAcao>
  );
}
