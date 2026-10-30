'use client';

import { Campo } from '@/components/ui/campos';
import { AreaTexto, FormAcao } from '@/components/ui/form-acao';
import { CampoCidade } from '@/features/localizacao/campo-cidade';
import type { EstadoForm } from '@/types/auth';

export interface ValoresEvento {
  nome?: string;
  descricao?: string;
  data?: string;
  municipioId?: string;
  cidadeRotulo?: string;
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
            <Campo rotulo="Data e hora (horário de Brasília)" id="data" type="datetime-local" required defaultValue={v.data} />
            <CampoCidade
              nome="municipioId"
              rotulo="Cidade do evento"
              obrigatorio
              inicial={v.municipioId && v.cidadeRotulo ? { codigo: Number(v.municipioId), rotulo: v.cidadeRotulo } : null}
            />
            <Campo rotulo="Endereço (opcional)" id="endereco" maxLength={255} defaultValue={v.endereco} />
            <Campo rotulo="Convidados estimados (opcional)" id="convidadosEstimados" type="number" min={1} defaultValue={v.convidadosEstimados} />
            <AreaTexto rotulo="Descrição (opcional)" id="descricao" maxLength={2000} defaultValue={v.descricao} />
          </>
        );
      }}
    </FormAcao>
  );
}
