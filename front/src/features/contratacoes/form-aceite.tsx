'use client';

import { CaixaMarcar } from '@/components/ui/controles';
import { FormAcao } from '@/components/ui/form-acao';
import type { EstadoForm } from '@/types/auth';

/** Aceite eletrônico: a caixa de concordância é obrigatória, e o texto diz o que fica registrado. */
export function FormAceite({ acao }: { acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm> }) {
  return (
    <FormAcao acao={acao} enviar="Aceitar contrato" icone="check" rascunho={false}>
      {() => (
        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-[1.5px] border-combina-border-focus bg-combina-surface p-3 text-sm leading-5 has-[:checked]:border-combina-dark">
          <CaixaMarcar name="concordo" required className="mt-0.5" />
          <span>
            Li o contrato e concordo com os termos. <span className="text-combina-text-muted">Ficam registrados a data, a hora, parte do IP e o navegador deste aceite.</span>
          </span>
        </label>
      )}
    </FormAcao>
  );
}
