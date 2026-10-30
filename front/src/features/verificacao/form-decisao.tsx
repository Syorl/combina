'use client';

import { useState } from 'react';
import { AreaTexto, FormAcao } from '@/components/ui/form-acao';
import type { EstadoForm } from '@/types/auth';

/** Decisão do selo Verificado direto da fila: aprovar ou rejeitar (rejeição exige motivo, que o fornecedor lê). */
export function FormDecisaoVerificacao({ acao }: { acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm> }) {
  const [status, setStatus] = useState('APROVADO');
  return (
    <FormAcao acao={acao} enviar="Registrar decisão">
      {(estado) => (
        <>
          <fieldset className="flex flex-wrap gap-2">
            <legend className="sr-only">Decisão</legend>
            {(['APROVADO', 'REJEITADO'] as const).map((s) => (
              <label key={s} className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border-[1.5px] px-4 text-sm font-bold ${status === s ? 'border-combina-primary bg-combina-primary-light' : 'border-combina-border-focus bg-white'}`}>
                <input type="radio" name="status" value={s} checked={status === s} onChange={() => setStatus(s)} className="size-4" />
                {s === 'APROVADO' ? 'Aprovar' : 'Rejeitar'}
              </label>
            ))}
          </fieldset>
          {status === 'REJEITADO' ? <AreaTexto id="motivoRejeicao" rotulo="Motivo da rejeição" required maxLength={500} rows={2} defaultValue={estado.campos?.motivoRejeicao} /> : null}
        </>
      )}
    </FormAcao>
  );
}
