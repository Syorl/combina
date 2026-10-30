'use client';

import { AreaTexto, FormAcao, Seletor } from '@/components/ui/form-acao';
import { criarSolicitacao } from './actions';

interface Props {
  fornecedorId: string;
  eventos: Array<[string, string]>;
  servicos: Array<[string, string]>;
}

export function FormSolicitacao({ fornecedorId, eventos, servicos }: Props) {
  return (
    <FormAcao acao={criarSolicitacao} enviar="Enviar solicitação">
      {(estado) => (
        <>
          <input type="hidden" name="fornecedorId" value={fornecedorId} />
          <Seletor id="eventoId" rotulo="Evento" required opcoes={eventos} vazio="Escolha um evento" defaultValue={estado.campos?.eventoId ?? ''} />
          <Seletor id="servicoId" rotulo="Serviço (opcional)" opcoes={servicos} vazio="Nenhum em especial" defaultValue={estado.campos?.servicoId ?? ''} />
          <AreaTexto id="mensagem" rotulo="Mensagem para o fornecedor" required minLength={5} maxLength={3000} defaultValue={estado.campos?.mensagem} />
        </>
      )}
    </FormAcao>
  );
}
