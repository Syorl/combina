'use client';

import { useState } from 'react';
import { CampoNumero } from '@/components/ui/campo-numero';
import { BotaoRadio } from '@/components/ui/controles';
import { AreaTexto, FormAcao, Seletor } from '@/components/ui/form-acao';
import { Folha } from '@/components/ui/folha';
import { DECISOES_OCORRENCIA, TIPOS_OCORRENCIA, formatarBRL } from '@/lib/formatar';
import type { EstadoForm } from '@/types/auth';

type Acao = (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;

export function FormOcorrencia({ acao }: { acao: Acao }) {
  return (
    <FormAcao acao={acao} enviar="Abrir ocorrência">
      {(estado) => (
        <>
          <Seletor id="tipo" rotulo="O que aconteceu?" required vazio="Escolha o tipo" opcoes={Object.entries(TIPOS_OCORRENCIA)} defaultValue={estado.campos?.tipo ?? ''} />
          <AreaTexto id="descricao" rotulo="Descreva (de 10 a 600 caracteres)" required minLength={10} maxLength={600} defaultValue={estado.campos?.descricao} />
          <AreaTexto id="evidenciasTexto" rotulo="Evidências em texto (opcional)" maxLength={2000} rows={3} defaultValue={estado.campos?.evidenciasTexto} />
          <p className="rounded-xl bg-combina-info-bg p-3 text-sm text-combina-info-text">
            Enquanto a ocorrência estiver aberta, o repasse ao fornecedor fica congelado. A equipe do Combina decide depois de ouvir as duas partes.
          </p>
        </>
      )}
    </FormAcao>
  );
}

export function FormRespostaOcorrencia({ acao }: { acao: Acao }) {
  return (
    <FormAcao acao={acao} enviar="Enviar resposta">
      {(estado) => <AreaTexto id="resposta" rotulo="Sua versão dos fatos" required minLength={5} maxLength={1000} rows={4} defaultValue={estado.campos?.resposta} />}
    </FormAcao>
  );
}

/** Decisão do admin com confirmação em folha: mostra o efeito financeiro antes de registrar (não dá para desfazer). */
export function FormDecisao({ acao, valor, protocolo }: { acao: Acao; valor: string; protocolo: string }) {
  const [aberta, setAberta] = useState(false);
  const [decisao, setDecisao] = useState('LIBERAR_FORNECEDOR');
  const [pct, setPct] = useState('50');
  const efeito =
    decisao === 'LIBERAR_FORNECEDOR'
      ? `O valor em custódia (até ${formatarBRL(valor)}) é liberado ao fornecedor.`
      : decisao === 'REEMBOLSO_INTEGRAL'
        ? `O valor pago é devolvido ao organizador e nada é repassado ao fornecedor.`
        : `${pct || '?'}% volta ao organizador e o restante é liberado ao fornecedor.`;

  return (
    <>
      <button type="button" onClick={() => setAberta(true)} className="min-h-12 rounded-xl bg-combina-dark px-5 font-bold text-white hover:bg-combina-dark-surface">
        Decidir {protocolo}
      </button>
      <Folha aberta={aberta} aoFechar={() => setAberta(false)} titulo={`Decidir ocorrência ${protocolo}`}>
        <Decisao acao={acao} efeito={efeito} decisao={decisao} setDecisao={setDecisao} pct={pct} setPct={setPct} fechar={() => setAberta(false)} />
      </Folha>
    </>
  );
}

function Decisao({ acao, efeito, decisao, setDecisao, pct, setPct, fechar }: { acao: Acao; efeito: string; decisao: string; setDecisao: (v: string) => void; pct: string; setPct: (v: string) => void; fechar: () => void }) {
  return (
    <FormAcao acao={acaoFechando(acao, fechar)} enviar="Confirmar decisão">
      {(estado) => (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className="text-sm font-semibold">Decisão</legend>
            {Object.entries(DECISOES_OCORRENCIA).map(([valor, rotulo]) => (
              <label key={valor} className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-[1.5px] px-4 ${decisao === valor ? 'border-combina-primary bg-combina-primary-light' : 'border-combina-border-focus bg-white'}`}>
                <BotaoRadio name="decisao" value={valor} checked={decisao === valor} onChange={() => setDecisao(valor)} />
                <span className="text-sm font-bold">{rotulo}</span>
              </label>
            ))}
          </fieldset>
          {decisao === 'ACORDO_PARCIAL' ? (
            <CampoNumero rotulo="Percentual de reembolso (1 a 99)" id="percentualReembolso" min={1} max={99} step={5} sufixo="%" required value={pct} onChange={(val) => setPct(val)} />
          ) : null}
          <AreaTexto id="justificativa" rotulo="Justificativa (as duas partes recebem)" required minLength={5} maxLength={1000} rows={3} defaultValue={estado.campos?.justificativa} />
          <p role="status" className="rounded-xl bg-combina-warning-bg p-3 text-sm font-medium text-combina-warning-text">{efeito} Esta decisão é definitiva.</p>
        </>
      )}
    </FormAcao>
  );
}

/** Fecha a folha quando a decisão é registrada (sem erro). */
function acaoFechando(acao: Acao, fechar: () => void): Acao {
  return async (estado, dados) => {
    const r = await acao(estado, dados);
    if (!r.erro) setTimeout(fechar, 900);
    return r;
  };
}

