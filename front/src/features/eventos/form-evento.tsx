'use client';

import { CampoDataHora } from '@/components/ui/campo-hora';
import { CampoNumero } from '@/components/ui/campo-numero';
import { Campo } from '@/components/ui/campos';
import { AreaTexto, FormAcao } from '@/components/ui/form-acao';
import { CampoLocal } from '@/features/localizacao/campo-local';
import type { EstadoForm } from '@/types/auth';

export interface ValoresEvento {
  nome?: string;
  descricao?: string;
  data?: string;
  municipioId?: string;
  cidadeRotulo?: string;
  bairro?: string;
  endereco?: string;
  convidadosEstimados?: string;
}

interface Props {
  acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;
  inicial?: ValoresEvento;
  enviar: string;
}

export function FormEvento({ acao, inicial = {}, enviar }: Props) {
  return (
    <FormAcao acao={acao} enviar={enviar}>
      {(estado) => {
        const v = { ...inicial, ...estado.campos };
        return (
          <>
            <Campo rotulo="Nome do evento" id="nome" required minLength={2} maxLength={120} defaultValue={v.nome} />
            <CampoDataHora rotulo="Data e hora (horário de Brasília)" id="data" required defaultValue={v.data} />
            <CampoLocal
              rotuloCidade="Cidade do evento"
              inicial={v.municipioId && v.cidadeRotulo ? { codigo: Number(v.municipioId), rotulo: v.cidadeRotulo, bairro: v.bairro } : null}
            />
            <Campo rotulo="Endereço (opcional)" id="endereco" maxLength={255} defaultValue={v.endereco} />
            <CampoNumero rotulo="Convidados estimados (opcional)" id="convidadosEstimados" min={1} step={10} defaultValue={v.convidadosEstimados} />
            <AreaTexto rotulo="Descrição (opcional)" id="descricao" maxLength={2000} defaultValue={v.descricao} />
          </>
        );
      }}
    </FormAcao>
  );
}
