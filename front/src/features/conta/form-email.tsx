'use client';

import { Campo } from '@/components/ui/campos';
import { FormAcao } from '@/components/ui/form-acao';
import type { EstadoForm } from '@/types/auth';

export function FormTrocarEmail({ acao, atual }: { acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>; atual: string }) {
  return (
    <FormAcao acao={acao} enviar="Enviar link de confirmação">
      {(estado) => (
        <>
          <p className="text-sm text-combina-text-muted">Seu e-mail atual (<strong>{atual}</strong>) continua valendo até você clicar no link enviado ao novo endereço. Ao confirmar, as outras sessões são encerradas.</p>
          <Campo rotulo="Novo e-mail" id="novoEmail" type="email" required maxLength={254} autoComplete="email" defaultValue={estado.campos?.novoEmail} />
          <Campo rotulo="Sua senha" id="senha" type="password" required maxLength={72} autoComplete="current-password" ajuda="Pedimos a senha para ninguém trocar o seu e-mail sem você saber." />
        </>
      )}
    </FormAcao>
  );
}
