'use client';

import { AreaTexto, FormAcao } from '@/components/ui/form-acao';
import type { EstadoForm } from '@/types/auth';

export function FormResposta({ acao }: { acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm> }) {
  return (
    <FormAcao acao={acao} enviar="Publicar resposta">
      {(estado) => <AreaTexto id="resposta" rotulo="Sua resposta pública" required maxLength={1000} rows={3} defaultValue={estado.campos?.resposta} />}
    </FormAcao>
  );
}
