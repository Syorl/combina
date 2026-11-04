'use client';

import { Campo } from '@/components/ui/campos';
import { CampoTelefone } from '@/components/ui/campos-mascarados';
import { AreaTexto, FormAcao } from '@/components/ui/form-acao';
import type { EstadoForm } from '@/types/auth';

export function FormPedidoVerificacao({ acao }: { acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm> }) {
  return (
    <FormAcao acao={acao} enviar="Enviar pedido">
      {(estado) => (
        <>
          <Campo rotulo="CNPJ" id="cnpj" required inputMode="numeric" maxLength={20} defaultValue={estado.campos?.cnpj} ajuda="Só números ou com pontuação." />
          <Campo rotulo="Razão social" id="razaoSocial" required minLength={3} maxLength={150} defaultValue={estado.campos?.razaoSocial} />
          <CampoTelefone rotulo="Telefone da empresa" id="telefoneVerificado" required defaultValue={estado.campos?.telefoneVerificado} />
          <AreaTexto id="comprovanteEnderecoDescricao" rotulo="Comprovante de endereço (descreva o documento)" required maxLength={500} rows={3} defaultValue={estado.campos?.comprovanteEnderecoDescricao} />
        </>
      )}
    </FormAcao>
  );
}
