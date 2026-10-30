'use client';

import { Campo } from '@/components/ui/campos';
import { FormAcao } from '@/components/ui/form-acao';
import type { EstadoForm } from '@/types/auth';

export function FormConvite({ acao }: { acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm> }) {
  return (
    <FormAcao acao={acao} enviar="Enviar convite">
      {(estado) => (
        <Campo rotulo="E-mail do organizador" id="email" type="email" required maxLength={254} autoComplete="off" defaultValue={estado.campos?.email} />
      )}
    </FormAcao>
  );
}
