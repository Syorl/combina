'use client';

import { Icone } from '@/components/ui/icones';
import { useState } from 'react';
import { Campo } from '@/components/ui/campos';
import { FormAcao } from '@/components/ui/form-acao';
import { Folha } from '@/components/ui/folha';
import type { EstadoForm } from '@/types/auth';

/** Exclusão em folha de confirmação: o aviso do que acontece vem antes dos campos (senha e a palavra EXCLUIR). */
export function ExcluirConta({ acao }: { acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm> }) {
  const [aberta, setAberta] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAberta(true)} className="inline-flex min-h-12 items-center gap-2 self-start rounded-xl border border-combina-danger-text/40 px-5 font-bold text-combina-danger-text hover:bg-combina-danger-bg">
        <Icone nome="lixeira" tamanho={16} /> Excluir minha conta
      </button>
      <Folha aberta={aberta} aoFechar={() => setAberta(false)} titulo="Excluir minha conta">
        <div className="flex flex-col gap-3 text-sm">
          <p className="rounded-xl bg-combina-danger-bg p-3 font-medium text-combina-danger-text">Isto não pode ser desfeito.</p>
          <ul className="list-disc pl-5 text-combina-text-subtle">
            <li>Seus dados pessoais (nome, e-mail, telefone) são anonimizados e você perde o acesso.</li>
            <li>Registros financeiros e de auditoria ficam guardados sem identificar você, como a lei exige.</li>
            <li>Não é possível excluir com contratação ativa ou ocorrência aberta: conclua ou cancele antes.</li>
          </ul>
          <FormAcao acao={acao} enviar="Excluir definitivamente">
            {() => (
              <>
                <Campo rotulo="Sua senha" id="senha" type="password" required minLength={6} autoComplete="current-password" />
                <Campo rotulo="Digite EXCLUIR para confirmar" id="confirmacao" required autoComplete="off" />
              </>
            )}
          </FormAcao>
        </div>
      </Folha>
    </>
  );
}
