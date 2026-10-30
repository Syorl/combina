'use client';

import { Campo } from '@/components/ui/campos';
import { FormAcao } from '@/components/ui/form-acao';
import { alterarSenha } from './actions-senha';

export function FormAlterarSenha() {
  return (
    <FormAcao acao={alterarSenha} enviar="Alterar senha">
      {() => (
        <>
          <Campo rotulo="Senha atual" id="senhaAtual" type="password" required maxLength={72} autoComplete="current-password" />
          <Campo rotulo="Nova senha (8 a 72 caracteres)" id="novaSenha" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
          <Campo rotulo="Confirmar nova senha" id="confirmacao" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
        </>
      )}
    </FormAcao>
  );
}
