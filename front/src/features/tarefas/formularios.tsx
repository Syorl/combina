'use client';

import { CampoData } from '@/components/ui/campo-data';
import { Campo } from '@/components/ui/campos';
import { AreaTexto, FormAcao, Seletor } from '@/components/ui/form-acao';
import { STATUS_TAREFA } from '@/lib/formatar';
import type { EstadoForm } from '@/types/auth';

type Acao = (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;

export interface ValoresTarefa {
  titulo?: string;
  descricao?: string;
  prazo?: string;
  responsavelId?: string;
  status?: string;
}

export function FormTarefa({
  acao,
  enviar,
  pessoas,
  inicial,
  mostrarStatus,
}: {
  acao: Acao;
  enviar: string;
  /** Dono e membros ativos: [usuarioId, nome]. */
  pessoas: Array<[string, string]>;
  inicial?: ValoresTarefa;
  mostrarStatus?: boolean;
}) {
  return (
    <FormAcao acao={acao} enviar={enviar}>
      {(estado) => {
        const v: ValoresTarefa = { ...inicial, ...estado.campos };
        return (
          <>
            <Campo rotulo="Tarefa" id="titulo" required maxLength={120} defaultValue={v.titulo} />
            <AreaTexto rotulo="Detalhes (opcional)" id="descricao" rows={3} maxLength={2000} defaultValue={v.descricao} />
            <CampoData rotulo="Prazo (opcional)" id="prazo" defaultValue={v.prazo} />
            <Seletor id="responsavelId" rotulo="Responsável" opcoes={pessoas} vazio="Sem responsável" defaultValue={v.responsavelId ?? ''} />
            {mostrarStatus ? (
              <Seletor id="status" rotulo="Situação" segmentado opcoes={Object.entries(STATUS_TAREFA)} defaultValue={v.status ?? 'PENDENTE'} />
            ) : null}
          </>
        );
      }}
    </FormAcao>
  );
}
