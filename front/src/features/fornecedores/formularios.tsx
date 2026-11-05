'use client';

import { useState } from 'react';
import { CampoData } from '@/components/ui/campo-data';
import { CampoNumero } from '@/components/ui/campo-numero';
import { Campo } from '@/components/ui/campos';
import { CampoMoeda, CampoTelefone } from '@/components/ui/campos-mascarados';
import { CaixaMarcar } from '@/components/ui/controles';
import { AreaTexto, FormAcao, Seletor } from '@/components/ui/form-acao';
import { CampoLocal } from '@/features/localizacao/campo-local';
import { CATEGORIAS, calcularSinal, formatarBRL, lerValorBRL } from '@/lib/formatar';
import type { EstadoForm } from '@/types/auth';

type Acao = (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;

export function FormPerfil({
  acao,
  inicial,
}: {
  acao: Acao;
  inicial?: {
    nomeComercial: string;
    descricao: string;
    municipioId: number;
    cidadeRotulo: string;
    bairro: string;
    raioAtendimentoKm: number;
    telefone: string;
  };
}) {
  return (
    <FormAcao acao={acao} enviar="Salvar perfil">
      {(estado) => {
        const v = { ...inicial, ...estado.campos };
        return (
          <>
            <Campo rotulo="Nome comercial" id="nomeComercial" required minLength={2} maxLength={120} defaultValue={v.nomeComercial} />
            <AreaTexto rotulo="Descrição" id="descricao" required maxLength={3000} defaultValue={v.descricao} />
            <CampoLocal
              rotuloCidade="Cidade-base"
              inicial={inicial ? { codigo: inicial.municipioId, rotulo: inicial.cidadeRotulo, bairro: String(v.bairro ?? '') } : null}
              ajudaCidade="Onde fica a sua loja. Os organizadores desta cidade e das vizinhas dentro do seu raio encontram você."
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <CampoNumero
                rotulo="Raio de atendimento (km)"
                id="raioAtendimentoKm"
                min={1}
                max={500}
                step={5}
                sufixo="km"
                required
                defaultValue={String(v.raioAtendimentoKm ?? 30)}
                ajuda="De 1 a 500 km a partir da cidade-base."
              />
            </div>
            <CampoTelefone rotulo="Telefone (opcional)" id="telefone" defaultValue={v.telefone} />
          </>
        );
      }}
    </FormAcao>
  );
}

export function FormServico({
  acao,
  enviar,
  inicial,
  mostrarAtivo,
}: {
  acao: Acao;
  enviar: string;
  inicial?: { categoria: string; titulo: string; descricao: string; precoBase: string; ativo?: boolean };
  mostrarAtivo?: boolean;
}) {
  return (
    <FormAcao acao={acao} enviar={enviar}>
      {(estado) => {
        const v = { ...inicial, ...estado.campos };
        return (
          <>
            <Seletor id="categoria" rotulo="Categoria" required opcoes={Object.entries(CATEGORIAS)} defaultValue={v.categoria ?? 'BUFFET'} />
            <Campo rotulo="Título" id="titulo" required minLength={2} maxLength={120} defaultValue={v.titulo} />
            <AreaTexto rotulo="Descrição" id="descricao" required maxLength={3000} defaultValue={v.descricao} />
            <CampoMoeda rotulo="Preço base em R$ (opcional)" id="precoBase" defaultValue={v.precoBase} />
            {mostrarAtivo ? (
              <label className="flex cursor-pointer items-center gap-2.5 text-sm">
                <CaixaMarcar name="ativo" defaultChecked={inicial?.ativo} />
                Serviço ativo (visível no marketplace)
              </label>
            ) : null}
          </>
        );
      }}
    </FormAcao>
  );
}

export function FormProposta({ acao }: { acao: Acao }) {
  return (
    <FormAcao acao={acao} enviar="Enviar proposta">
      {(estado) => <CamposProposta campos={estado.campos} />}
    </FormAcao>
  );
}

/** Campos da proposta com prévia do sinal e do saldo (a API faz o cálculo oficial; aqui é só para o fornecedor conferir). */
function CamposProposta({ campos }: { campos?: Record<string, string> }) {
  const [valor, setValor] = useState(campos?.valor ?? '');
  const [percentual, setPercentual] = useState(campos?.percentualSinal ?? '40');
  const total = lerValorBRL(valor);
  const pct = Number(percentual);
  const previa = total && Number(total) > 0 && Number.isInteger(pct) && pct >= 30 && pct <= 50 ? calcularSinal(total, pct) : null;
  return (
    <>
      <CampoMoeda rotulo="Valor total em R$" id="valor" required value={valor} onChange={(e) => setValor(e.target.value)} />
      <CampoNumero
        rotulo="Sinal (% do valor)"
        id="percentualSinal"
        min={30}
        max={50}
        step={5}
        sufixo="%"
        required
        value={percentual}
        onChange={(val) => setPercentual(val)}
        ajuda="De 30% a 50%. O organizador paga o sinal para confirmar a data e o saldo até o dia do evento."
      />
      <p role="status" aria-live="polite" className="rounded-xl bg-combina-background p-3 text-sm">
        {previa ? (
          <>
            Sinal de {pct}%: <strong>{formatarBRL(previa.sinal)}</strong> · Saldo: <strong>{formatarBRL(previa.saldo)}</strong>
          </>
        ) : (
          'Informe o valor e um sinal de 30% a 50% para ver os valores.'
        )}
      </p>
      <AreaTexto rotulo="Descrição da proposta" id="descricao" required minLength={5} maxLength={3000} defaultValue={campos?.descricao} />
      <CampoData rotulo="Válida até" id="validaAte" required defaultValue={campos?.validaAte} />
    </>
  );
}
