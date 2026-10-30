'use client';

import { Campo } from '@/components/ui/campos';
import { AreaTexto, FormAcao } from '@/components/ui/form-acao';
import type { EstadoForm } from '@/types/auth';

export interface ValoresItem {
  inicio?: string;
  fim?: string;
  atividade?: string;
  local?: string;
  observacao?: string;
}

export function FormItem({
  acao,
  enviar,
  inicial,
}: {
  acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;
  enviar: string;
  inicial?: ValoresItem;
}) {
  return (
    <FormAcao acao={acao} enviar={enviar}>
      {(estado) => {
        const v: ValoresItem = { ...inicial, ...estado.campos };
        return (
          <>
            <Campo rotulo="Atividade" id="atividade" required maxLength={200} defaultValue={v.atividade} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Campo rotulo="Início (horário de Brasília)" id="inicio" type="datetime-local" required defaultValue={v.inicio} />
              <Campo rotulo="Fim (opcional)" id="fim" type="datetime-local" defaultValue={v.fim} />
            </div>
            <Campo rotulo="Local (opcional)" id="local" maxLength={200} defaultValue={v.local} />
            <AreaTexto rotulo="Observação (opcional)" id="observacao" rows={3} maxLength={2000} defaultValue={v.observacao} />
          </>
        );
      }}
    </FormAcao>
  );
}
