'use client';

import { useState } from 'react';
import { CampoDataHora } from '@/components/ui/campo-hora';
import { CampoMoeda } from '@/components/ui/campos-mascarados';
import { BotaoRadio, CaixaMarcar } from '@/components/ui/controles';
import { AreaTexto, FormAcao } from '@/components/ui/form-acao';
import { SITUACAO_MUDANCA_DATA } from '@/lib/formatar';
import type { EstadoForm } from '@/types/auth';

type Acao = (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;

export function FormNovaData({ acao }: { acao: Acao }) {
  return (
    <FormAcao acao={acao} enviar="Pedir aos fornecedores">
      {(estado) => (
        <CampoDataHora
          rotulo="Nova data e horário (Brasília)"
          id="novaData"
          required
          defaultValue={estado.campos?.novaData}
          ajuda="Cada fornecedor contratado recebe o pedido e diz se atende sem custo, com custo extra ou se não consegue. Nada muda até você confirmar."
        />
      )}
    </FormAcao>
  );
}

/** Confirmação final: o organizador aceita os custos extras e/ou o cancelamento dos indisponíveis, conforme as respostas. */
export function FormConfirmar({ acao, temCusto, temIndisponivel, pendentes }: { acao: Acao; temCusto: boolean; temIndisponivel: boolean; pendentes: number }) {
  return (
    <FormAcao acao={acao} enviar="Confirmar nova data">
      {() => (
        <>
          {pendentes > 0 ? (
            <p role="status" className="rounded-xl bg-combina-warning-bg p-3 text-sm text-combina-warning-text">
              Ainda há {pendentes} {pendentes === 1 ? 'fornecedor' : 'fornecedores'} sem responder. Só dá para confirmar quando todos responderem.
            </p>
          ) : null}
          {temCusto ? (
            <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
              <CaixaMarcar name="aceitaCustoExtra" required className="mt-0.5" />
              <span>Aceito pagar os custos extras informados pelos fornecedores.</span>
            </label>
          ) : null}
          {temIndisponivel ? (
            <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
              <CaixaMarcar name="cancelarIndisponiveis" required className="mt-0.5" />
              <span>Aceito cancelar os serviços dos fornecedores indisponíveis na nova data.</span>
            </label>
          ) : null}
        </>
      )}
    </FormAcao>
  );
}

/** Resposta do fornecedor: sem custo, com custo extra (valor obrigatório) ou indisponível. */
export function FormRespostaData({ acao }: { acao: Acao }) {
  const [situacao, setSituacao] = useState('DISPONIVEL');
  return (
    <FormAcao acao={acao} enviar="Enviar resposta">
      {(estado) => (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-semibold">Você consegue atender na nova data?</legend>
            {(['DISPONIVEL', 'DISPONIVEL_COM_CUSTO', 'INDISPONIVEL'] as const).map((s) => (
              <label key={s} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-[1.5px] px-4 ${situacao === s ? 'border-combina-primary bg-combina-primary-light' : 'border-combina-border-focus bg-white'}`}>
                <BotaoRadio name="situacao" value={s} checked={situacao === s} onChange={() => setSituacao(s)} />
                <span className="font-bold">{SITUACAO_MUDANCA_DATA[s]}</span>
              </label>
            ))}
          </fieldset>
          {situacao === 'DISPONIVEL_COM_CUSTO' ? (
            <CampoMoeda rotulo="Custo extra em R$" id="custoAdicional" required defaultValue={estado.campos?.custoAdicional} />
          ) : null}
          <AreaTexto id="observacao" rotulo="Observação (opcional)" maxLength={1000} rows={3} defaultValue={estado.campos?.observacao} />
        </>
      )}
    </FormAcao>
  );
}
