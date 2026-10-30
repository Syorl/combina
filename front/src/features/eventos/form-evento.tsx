'use client';

import { Campo } from '@/components/ui/campos';
import { AreaTexto, FormAcao } from '@/components/ui/form-acao';
import type { EstadoForm } from '@/types/auth';

export interface ValoresEvento {
  nome?: string;
  descricao?: string;
  data?: string;
  cidade?: string;
  uf?: string;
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
            <div className="grid grid-cols-[1fr_5rem] gap-3">
              <Campo rotulo="Cidade" id="cidade" required minLength={2} maxLength={100} defaultValue={v.cidade} />
              <Campo rotulo="UF" id="uf" required minLength={2} maxLength={2} defaultValue={v.uf} autoCapitalize="characters" />
            </div>
            <Campo rotulo="Endereço (opcional)" id="endereco" maxLength={255} defaultValue={v.endereco} />
            <Campo rotulo="Convidados estimados (opcional)" id="convidadosEstimados" type="number" min={1} defaultValue={v.convidadosEstimados} />
            <AreaTexto rotulo="Descrição (opcional)" id="descricao" maxLength={2000} defaultValue={v.descricao} />
          </>
        );
      }}
    </FormAcao>
  );
}
