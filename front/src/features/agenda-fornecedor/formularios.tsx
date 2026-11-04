'use client';

import { Campo } from '@/components/ui/campos';
import { FormAcao } from '@/components/ui/form-acao';
import type { EstadoForm } from '@/types/auth';

type Acao = (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;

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
