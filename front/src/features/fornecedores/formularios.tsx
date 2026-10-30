'use client';

import { Campo } from '@/components/ui/campos';
import { AreaTexto, FormAcao, Seletor } from '@/components/ui/form-acao';
import { CampoCidade } from '@/features/localizacao/campo-cidade';
import { CATEGORIAS } from '@/lib/formatar';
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
            <CampoCidade
              nome="municipioId"
              rotulo="Cidade-base"
              obrigatorio
              inicial={inicial ? { codigo: inicial.municipioId, rotulo: inicial.cidadeRotulo } : null}
              ajuda="Onde fica a sua loja. Os organizadores desta cidade e das vizinhas dentro do seu raio encontram você."
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Campo rotulo="Bairro (opcional)" id="bairro" maxLength={80} defaultValue={String(v.bairro ?? '')} />
              <Campo
                rotulo="Raio de atendimento (km)"
                id="raioAtendimentoKm"
                type="number"
                inputMode="numeric"
                min={1}
                max={500}
                required
                defaultValue={String(v.raioAtendimentoKm ?? 30)}
                ajuda="De 1 a 500 km a partir da cidade-base."
              />
            </div>
            <Campo rotulo="Telefone (opcional)" id="telefone" type="tel" minLength={8} maxLength={20} autoComplete="tel" defaultValue={v.telefone} />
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
            <Campo rotulo="Preço base em R$ (opcional, ex.: 1.234,56)" id="precoBase" inputMode="decimal" defaultValue={v.precoBase} />
            {mostrarAtivo ? (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="ativo" defaultChecked={inicial?.ativo} className="size-4" />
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
      {(estado) => (
        <>
          <Campo rotulo="Valor total em R$ (ex.: 1.234,56)" id="valor" required inputMode="decimal" defaultValue={estado.campos?.valor} />
          <AreaTexto rotulo="Descrição da proposta" id="descricao" required minLength={5} maxLength={3000} defaultValue={estado.campos?.descricao} />
          <Campo rotulo="Válida até" id="validaAte" type="date" required defaultValue={estado.campos?.validaAte} />
        </>
      )}
    </FormAcao>
  );
}
