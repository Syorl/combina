'use client';

import { useState } from 'react';
import { AreaTexto, FormAcao, Seletor } from '@/components/ui/form-acao';
import { CaixaMarcar } from '@/components/ui/controles';
import { criarSolicitacao } from './actions';

interface Props {
  fornecedorId: string;
  eventos: Array<[string, string]>;
  servicos: Array<[string, string]>;
  /** Pacotes ativos da loja ([id, "Nome · a partir de R$ X"]) e o que veio escolhido pelo cartão do pacote. */
  pacotes?: Array<[string, string]>;
  pacoteInicial?: string;
  /** Motivo de indisponibilidade do fornecedor na data de cada evento (só os eventos indisponíveis têm entrada). */
  indisponiveis?: Record<string, string>;
  /** Fotos no moodboard de cada evento (f9-14): com fotos, dá para anexar o moodboard ao pedido. */
  moodboards?: Record<string, number>;
}

export function FormSolicitacao({ fornecedorId, eventos, servicos, pacotes = [], pacoteInicial, indisponiveis = {}, moodboards = {} }: Props) {
  const [eventoId, setEventoId] = useState<string | null>(null);

  return (
    <FormAcao acao={criarSolicitacao} enviar="Enviar pedido de orçamento">
      {(estado) => {
        const escolhido = eventoId ?? estado.campos?.eventoId ?? '';
        const motivo = indisponiveis[escolhido];
        return (
          <>
            <input type="hidden" name="fornecedorId" value={fornecedorId} />
            <Seletor
              id="eventoId"
              rotulo="Evento"
              required
              opcoes={eventos}
              vazio="Escolha um evento"
              defaultValue={estado.campos?.eventoId ?? ''}
              onChange={(e) => setEventoId(e.target.value)}
              aria-describedby={motivo ? 'aviso-indisponivel' : undefined}
            />
            {motivo ? (
              <p id="aviso-indisponivel" role="status" className="rounded-xl bg-combina-warning-bg px-4 py-3 text-sm font-medium text-combina-warning-text">
                Atenção: este fornecedor está indisponível na data do evento ({motivo}). Você ainda pode enviar o pedido, mas o aceite de uma proposta pode ser recusado. Considere escolher outro fornecedor.
              </p>
            ) : null}
            {pacotes.length > 0 ? (
              <Seletor id="pacoteId" rotulo="Pacote (opcional)" opcoes={pacotes} vazio="Nenhum pacote em especial" defaultValue={estado.campos?.pacoteId ?? pacoteInicial ?? ''} />
            ) : null}
            <Seletor id="servicoId" rotulo="Serviço (opcional)" opcoes={servicos} vazio="Nenhum em especial" defaultValue={estado.campos?.servicoId ?? ''} />
            <AreaTexto id="mensagem" rotulo="Mensagem para o fornecedor" required minLength={5} maxLength={3000} defaultValue={estado.campos?.mensagem} />
            {escolhido && (moodboards[escolhido] ?? 0) > 0 ? (
              <CaixaMarcar
                name="anexarMoodboard"
                value="1"
                defaultChecked
                rotulo="Anexar moodboard"
                descricao={`O fornecedor vê as ${moodboards[escolhido]} ${moodboards[escolhido] === 1 ? 'foto' : 'fotos'} de referência do evento, só para leitura.`}
              />
            ) : null}
          </>
        );
      }}
    </FormAcao>
  );
}
