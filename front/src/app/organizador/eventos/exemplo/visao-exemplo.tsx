'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Dados, Secao, Selo, classeBotaoSecundario } from '@/components/ui/blocos';
import { CaixaMarcar } from '@/components/ui/controles';
import { Icone } from '@/components/ui/icones';
import { desativarEventoExemplo, type EventoExemplo } from '@/lib/evento-exemplo';
import { formatarBRL } from '@/lib/formatar';

export function BotaoSairExemplo() {
  const router = useRouter();

  function sairDoModoExemplo() {
    desativarEventoExemplo();
    router.push('/organizador/eventos');
  }

  return (
    <button type="button" onClick={sairDoModoExemplo} className={classeBotaoSecundario}>
      Sair do exemplo
    </button>
  );
}

export function VisaoEventoExemplo({ eventoInicial }: { eventoInicial: EventoExemplo }) {
  const [evento, setEvento] = useState<EventoExemplo>(eventoInicial);

  function alternarTarefa(id: string) {
    setEvento((prev) => ({
      ...prev,
      tarefas: prev.tarefas.map((t) => (t.id === id ? { ...t, concluida: !t.concluida } : t)),
    }));
  }

  const tarefasConcluidas = evento.tarefas.filter((t) => t.concluida).length;
  const pctTarefas = Math.round((tarefasConcluidas / evento.tarefas.length) * 100);

  return (
    <div className="flex flex-col gap-6">
      {/* Banner de Demonstração */}
      <div className="flex flex-col gap-2 rounded-2xl border-2 border-combina-primary-dark/30 bg-combina-primary-light p-4 text-combina-dark">
        <div className="flex items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-xl bg-combina-surface text-combina-primary-dark shadow-sm">
            <Icone nome="olho" tamanho={18} />
          </span>
          <h2 className="text-base font-extrabold text-combina-primary-dark">
            Modo de Demonstração: Evento de Exemplo
          </h2>
        </div>
        <p className="text-sm text-combina-text-subtle">
          Este é um exemplo completo com dados fictícios carregados localmente para você experimentar o painel do
          evento, tarefas e comparação de pedidos de orçamento sem precisar preencher nada do zero.
        </p>
      </div>

      {/* Resumo do Orçamento e Progresso */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1 rounded-2xl border border-combina-border-base bg-white p-4 shadow-card">
          <span className="text-xs font-semibold text-combina-text-muted">Orçamento Total Estimado</span>
          <span className="text-2xl font-extrabold text-combina-dark">{formatarBRL(String(evento.orcamentoTotal))}</span>
          <span className="text-xs text-combina-text-subtle">Definido no planejamento</span>
        </div>
        <div className="flex flex-col gap-1 rounded-2xl border border-combina-border-base bg-white p-4 shadow-card">
          <span className="text-xs font-semibold text-combina-text-muted">Propostas Recebidas</span>
          <span className="text-2xl font-extrabold text-emerald-700">R$ 18.700,00</span>
          <span className="text-xs text-combina-text-subtle">2 propostas prontas para comparar</span>
        </div>
        <div className="flex flex-col gap-1 rounded-2xl border border-combina-border-base bg-white p-4 shadow-card">
          <span className="text-xs font-semibold text-combina-text-muted">Tarefas Concluídas</span>
          <span className="text-2xl font-extrabold text-combina-dark">
            {tarefasConcluidas} de {evento.tarefas.length} ({pctTarefas}%)
          </span>
          <span className="text-xs text-combina-text-subtle">Checklist da jornada</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Pedidos de Orçamento Fictícios */}
        <Secao
          titulo="Pedidos de orçamento"
          descricao="Acompanhe propostas recebidas e converse com fornecedores em tempo real."
        >
          <ul className="flex flex-col divide-y divide-combina-border-light rounded-2xl border border-combina-border-base bg-white p-2 shadow-card">
            {evento.pedidos.map((p) => (
              <li key={p.id} className="flex flex-col gap-2 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-extrabold text-combina-dark">{p.fornecedorNome}</h3>
                    <span className="text-xs font-semibold text-combina-text-muted">{p.categoria}</span>
                  </div>
                  <Selo cor={p.status === 'Proposta recebida' ? 'verde' : 'amarelo'}>{p.status}</Selo>
                </div>
                <p className="text-xs text-combina-text-subtle">{p.detalhes}</p>
                <div className="flex items-center justify-between pt-1 text-xs">
                  <span className="font-bold text-combina-dark">Valor: {p.valor}</span>
                  <span className="text-combina-text-muted">Sinal: {p.sinal}</span>
                </div>
              </li>
            ))}
          </ul>
        </Secao>

        {/* Checklist de Tarefas Interativo */}
        <Secao
          titulo="Checklist do evento"
          descricao="Organize suas pendências. Clique nas caixas para experimentar o controle."
        >
          <ul className="flex flex-col gap-2 rounded-2xl border border-combina-border-base bg-white p-4 shadow-card">
            {evento.tarefas.map((t) => (
              <li
                key={t.id}
                onClick={() => alternarTarefa(t.id)}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl p-2.5 transition-colors hover:bg-combina-background ${
                  t.concluida ? 'opacity-60' : ''
                }`}
              >
                <label className="flex cursor-pointer items-center gap-3 text-sm">
                  <CaixaMarcar
                    checked={t.concluida}
                    onChange={() => alternarTarefa(t.id)}
                  />
                  <span className={t.concluida ? 'line-through text-combina-text-muted' : 'font-semibold text-combina-dark'}>
                    {t.titulo}
                  </span>
                </label>
                <span className="rounded-md bg-combina-background px-2 py-0.5 text-[11px] font-bold text-combina-text-muted">
                  {t.categoria}
                </span>
              </li>
            ))}
          </ul>
        </Secao>
      </div>

      {/* Informações Gerais do Evento */}
      <Secao titulo="Dados do evento">
        <Dados
          itens={[
            ['Tipo de evento', evento.tipoEvento],
            ['Horário previsto', `${evento.horarioInicio} às ${evento.horarioFim}`],
            ['Endereço completo', `${evento.endereco}, ${evento.bairro} — ${evento.cidade}/${evento.uf}`],
            ['Descrição', evento.descricao],
          ]}
        />
      </Secao>
    </div>
  );
}
