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
import { Icone } from '@/components/ui/icones';
import { toast } from '@/components/ui/toasts';
import type { ModeloProposta } from '@/types/dominio';
import { FolhaSalvarModelo, FolhaUsarModelo } from './folha-modelos-proposta';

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
  const [descricao, setDescricao] = useState(campos?.descricao ?? '');
  const [validaAte, setValidaAte] = useState(campos?.validaAte ?? '');
  const [folhaUsarAberta, setFolhaUsarAberta] = useState(false);
  const [folhaSalvarAberta, setFolhaSalvarAberta] = useState(false);

  const total = lerValorBRL(valor);
  const pct = Number(percentual);
  const previa = total && Number(total) > 0 && Number.isInteger(pct) && pct >= 30 && pct <= 50 ? calcularSinal(total, pct) : null;

  const aplicarModelo = (modelo: ModeloProposta) => {
    const valStr = formatarBRL(String(modelo.valorBase)).replace(/^R\$\s*/, '');
    setValor(valStr);
    setPercentual(String(modelo.percentualSinal));
    const desc = modelo.observacoes
      ? `${modelo.itensInclusos}\n\nObservações:\n${modelo.observacoes}`
      : modelo.itensInclusos;
    setDescricao(desc);
    const d = new Date();
    d.setDate(d.getDate() + (modelo.validadeDias || 15));
    const isoData = d.toISOString().split('T')[0];
    setValidaAte(isoData);
    toast(`Modelo "${modelo.nome}" aplicado!`);
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-combina-border-focus/40 pb-3">
        <span className="text-xs font-semibold text-combina-text-muted">
          Modelos de proposta
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFolhaUsarAberta(true)}
            className="flex items-center gap-1.5 rounded-xl border border-combina-border-focus bg-combina-surface px-3 py-1.5 text-xs font-bold text-combina-dark transition-colors hover:border-combina-primary hover:text-combina-primary"
          >
            <Icone nome="documento" tamanho={15} />
            <span>Usar modelo</span>
          </button>
          <button
            type="button"
            onClick={() => setFolhaSalvarAberta(true)}
            className="flex items-center gap-1.5 rounded-xl border border-combina-border-focus bg-combina-surface px-3 py-1.5 text-xs font-bold text-combina-dark transition-colors hover:border-combina-primary hover:text-combina-primary"
          >
            <Icone nome="mais" tamanho={15} />
            <span>Salvar como modelo</span>
          </button>
        </div>
      </div>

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
      <AreaTexto
        rotulo="Descrição da proposta"
        id="descricao"
        required
        minLength={5}
        maxLength={3000}
        value={descricao}
        onChange={(e) => setDescricao(e.target.value)}
      />
      <CampoData
        rotulo="Válida até"
        id="validaAte"
        required
        value={validaAte}
        onChange={(iso) => setValidaAte(iso)}
      />

      <FolhaUsarModelo
        aberta={folhaUsarAberta}
        aoFechar={() => setFolhaUsarAberta(false)}
        aoAplicar={aplicarModelo}
      />
      <FolhaSalvarModelo
        aberta={folhaSalvarAberta}
        aoFechar={() => setFolhaSalvarAberta(false)}
        dadosAtuais={{ valor, percentual, descricao, validaAte }}
      />
    </>
  );
}
