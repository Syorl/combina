'use client';

import { CampoDataHora } from '@/components/ui/campo-hora';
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
            {/* Sempre empilhados: o formulário fica numa coluna estreita ao lado da programação e os dois lado a lado estouravam o cartão. */}
            <div className="grid grid-cols-1 gap-3">
              <CampoDataHora rotulo="Início (horário de Brasília)" id="inicio" required defaultValue={v.inicio} />
              <CampoDataHora rotulo="Fim (opcional)" id="fim" defaultValue={v.fim} />
            </div>
            <Campo rotulo="Local (opcional)" id="local" maxLength={200} defaultValue={v.local} />
            <AreaTexto rotulo="Observação (opcional)" id="observacao" rows={3} maxLength={2000} defaultValue={v.observacao} />
          </>
        );
      }}
    </FormAcao>
  );
}
