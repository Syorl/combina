'use client';

import { AreaTexto, FormAcao } from '@/components/ui/form-acao';
import type { EstadoForm } from '@/types/auth';

/** `chave` separa o rascunho de cada avaliação quando há várias na mesma página. */
export function FormResposta({ acao, chave }: { acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>; chave?: string }) {
  return (
    <FormAcao acao={acao} enviar="Publicar resposta" rascunho={chave ?? true}>
      {(estado) => <AreaTexto id="resposta" rotulo="Sua resposta pública" required maxLength={1000} rows={3} defaultValue={estado.campos?.resposta} />}
    </FormAcao>
  );
}
