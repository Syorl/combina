'use client';

import { Campo } from '@/components/ui/campos';
import { FormAcao } from '@/components/ui/form-acao';
import type { EstadoForm } from '@/types/auth';

type Acao = (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;

export function FormBloqueio({ acao, mes }: { acao: Acao; mes: string }) {
  return (
    <FormAcao acao={acao} enviar="Bloquear">
      {(estado) => (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Campo rotulo="Dia (ou início do período)" id="dataInicio" type="date" required defaultValue={estado.campos?.dataInicio ?? `${mes}-01`} />
            <Campo rotulo="Último dia (opcional)" id="dataFim" type="date" defaultValue={estado.campos?.dataFim} ajuda="Deixe em branco para bloquear só um dia." />
          </div>
          <Campo rotulo="Motivo (opcional)" id="motivo" maxLength={255} defaultValue={estado.campos?.motivo} ajuda="Só você vê o motivo." />
        </>
      )}
    </FormAcao>
  );
}

export function FormCapacidade({ acao, atual }: { acao: Acao; atual: number }) {
  return (
    <FormAcao acao={acao} enviar="Salvar capacidade">
      {(estado) => (
        <Campo
          rotulo="Eventos por dia"
          id="capacidadePorDia"
          type="number"
          inputMode="numeric"
          min={1}
          max={50}
          required
          defaultValue={estado.campos?.capacidadePorDia ?? String(atual)}
          ajuda="Quantos eventos você atende no mesmo dia. Quando chegar ao limite, o dia aparece como contratado e novos aceites são recusados."
        />
      )}
    </FormAcao>
  );
}
