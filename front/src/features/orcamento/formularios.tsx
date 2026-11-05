'use client';

import { CampoData } from '@/components/ui/campo-data';
import { Campo } from '@/components/ui/campos';
import { CampoMoeda } from '@/components/ui/campos-mascarados';
import { FormAcao, Seletor } from '@/components/ui/form-acao';
import { CATEGORIAS } from '@/lib/formatar';
import type { EstadoForm } from '@/types/auth';

type Acao = (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;

export function FormOrcamento({ acao, inicial }: { acao: Acao; inicial: Record<string, string> }) {
  return (
    <FormAcao acao={acao} enviar="Salvar orçamento">
      {(estado) => {
        const v = { ...inicial, ...estado.campos };
        return (
          <>
            <CampoMoeda rotulo="Teto total em R$" id="teto" required defaultValue={v.teto} />
            <fieldset className="flex flex-col gap-3 rounded-xl border border-combina-border-base p-3">
              <legend className="px-1 text-sm font-medium text-combina-dark">Tetos por categoria (opcional)</legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {Object.entries(CATEGORIAS).map(([chave, rotulo]) => (
                  <CampoMoeda key={chave} rotulo={rotulo} id={`teto_${chave}`} defaultValue={v[`teto_${chave}`]} />
                ))}
              </div>
            </fieldset>
          </>
        );
      }}
    </FormAcao>
  );
}

export function FormGasto({
  acao,
  enviar,
  inicial,
}: {
  acao: Acao;
  enviar: string;
  inicial?: { descricao: string; categoria: string; valor: string; data: string };
}) {
  return (
    <FormAcao acao={acao} enviar={enviar}>
      {(estado) => {
        const v = { ...inicial, ...estado.campos };
        return (
          <>
            <Campo rotulo="Descrição" id="descricao" required maxLength={200} defaultValue={v.descricao} />
            <Seletor id="categoria" rotulo="Categoria" required opcoes={Object.entries(CATEGORIAS)} defaultValue={v.categoria ?? 'OUTROS'} />
            <CampoMoeda rotulo="Valor em R$" id="valor" required defaultValue={v.valor} />
            <CampoData rotulo="Data do gasto" id="data" required defaultValue={v.data} />
          </>
        );
      }}
    </FormAcao>
  );
}
