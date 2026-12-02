'use client';

import { useState } from 'react';
import { CampoHora } from '@/components/ui/campo-hora';
import { Interruptor } from '@/components/ui/controles';
import { FormAcao } from '@/components/ui/form-acao';
import type { PreferenciaNaoPerturbe } from './acoes';
import { salvarNaoPerturbe } from './acoes';

/** Não perturbe: push e e-mail esperam o fim do período e chegam num resumo só. */
export function FormNaoPerturbe({ inicial }: { inicial: PreferenciaNaoPerturbe }) {
  const [ativo, setAtivo] = useState(inicial.ativo);
  return (
    <FormAcao acao={salvarNaoPerturbe} enviar="Salvar não perturbe" rascunho={false}>
      {(estado) => (
        <>
          <Interruptor
            name="ativo"
            checked={ativo}
            onChange={(e) => setAtivo(e.currentTarget.checked)}
            rotulo="Não perturbe"
            descricao="Durante o período, push e e-mail não saem; no fim você recebe um resumo único. Pedidos do Agora chegam normalmente enquanto sua loja estiver aberta."
          />
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
            <CampoHora id="inicio" name="inicio" rotulo="De" required defaultValue={estado.campos?.inicio ?? inicial.inicio} />
            <CampoHora id="fim" name="fim" rotulo="Até" required defaultValue={estado.campos?.fim ?? inicial.fim} />
          </div>
        </>
      )}
    </FormAcao>
  );
}
