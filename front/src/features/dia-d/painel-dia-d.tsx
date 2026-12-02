'use client';

import Link from 'next/link';
import { useEffect, useState, useTransition } from 'react';
import { io, type Socket } from 'socket.io-client';
import { Icone } from '@/components/ui/icones';
import { ROTULOS_ETAPA_DIA_D, formatarData } from '@/lib/formatar';
import type { EtapaDiaD, FornecedorDiaD, PainelDiaDDados } from '@/types/dominio';
import { obterTicketChat } from '@/features/chat/actions';
import { alternarStatusTarefaDiaD, atualizarStatusFornecedorDiaD } from './actions';
import { abrirOcorrencia } from '@/features/ocorrencias/actions';
import { FormOcorrencia } from '@/features/ocorrencias/formularios';

interface Props {
  dadosIniciais: PainelDiaDDados;
}

const CORES_STATUS: Record<EtapaDiaD, { bg: string; texto: string; border: string; badge: string }> = {
  A_CAMINHO: {
    bg: 'bg-blue-500/10',
    texto: 'text-combina-info-text',
    border: 'border-blue-400',
    badge: 'bg-blue-600 text-white',
  },
  CHEGOU: {
    bg: 'bg-combina-warning-bg',
    texto: 'text-combina-warning-text',
    border: 'border-combina-warning-text/40',
    badge: 'bg-combina-serpentina text-[#22163A]',
  },
  MONTANDO: {
    bg: 'bg-purple-500/10',
    texto: 'text-combina-info-text',
    border: 'border-purple-400',
    badge: 'bg-purple-600 text-white',
  },
  PRONTO: {
    bg: 'bg-combina-success-bg',
    texto: 'text-combina-success-text',
    border: 'border-combina-success-text/30',
    badge: 'bg-combina-success-text text-combina-surface',
  },
  FINALIZADO: {
    bg: 'bg-zinc-500/10',
    texto: 'text-combina-text-subtle',
    border: 'border-combina-border-base',
    badge: 'bg-zinc-600 text-white',
  },
};

const ETAPAS_ORDEM: EtapaDiaD[] = ['A_CAMINHO', 'CHEGOU', 'MONTANDO', 'PRONTO', 'FINALIZADO'];

export function PainelDiaD({ dadosIniciais }: Props) {
  const [fornecedores, setFornecedores] = useState<FornecedorDiaD[]>(dadosIniciais.fornecedores);
  const [tarefas, setTarefas] = useState(dadosIniciais.tarefasDoDia);
  const [horaAtual, setHoraAtual] = useState<string>('');
  const [cronogramaAberto, setCronogramaAberto] = useState(false);
  const [fornecedorOcorrencia, setFornecedorOcorrencia] = useState<FornecedorDiaD | null>(null);
  const [modalOcorrenciaAberta, setModalOcorrenciaAberta] = useState(false);
  const [alertaRecente, setAlertaRecente] = useState<{ texto: string } | null>(null);

  const [, startTransition] = useTransition();

  // Relógio vivo a cada segundo
  useEffect(() => {
    function atualizar() {
      const agora = new Date();
      setHoraAtual(
        new Intl.DateTimeFormat('pt-BR', {
          timeZone: 'America/Sao_Paulo',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }).format(agora),
      );
    }
    atualizar();
    const timer = setInterval(atualizar, 1000);
    return () => clearInterval(timer);
  }, []);

  // Conexão WebSocket para atualizar os status em tempo real
  useEffect(() => {
    let encerrado = false;
    let socket: Socket | null = null;

    async function conectar() {
      try {
        const ticketInfo = await obterTicketChat();
        if (encerrado || !ticketInfo.ok) return;

        let ticketInicial: string | null = ticketInfo.ticket;
        socket = io(ticketInfo.url || undefined, {
          transports: ['websocket'],
          reconnection: true,
          reconnectionDelay: 1000,
          reconnectionDelayMax: 10_000,
          auth: (entregar) => {
            if (ticketInicial) {
              const t = ticketInicial;
              ticketInicial = null;
              entregar({ ticket: t });
              return;
            }
            void obterTicketChat().then((r) => entregar(r.ok ? { ticket: r.ticket } : {}));
          },
        });

        socket.on(
          'diad:status',
          (payload: {
            contratacaoId: string;
            etapa: EtapaDiaD;
            rotuloEtapa: string;
            fornecedorNome: string;
            quando: string;
          }) => {
            setFornecedores((atuais) =>
              atuais.map((f) =>
                f.contratacaoId === payload.contratacaoId
                  ? {
                      ...f,
                      etapaAtual: payload.etapa,
                      rotuloEtapa: payload.rotuloEtapa,
                      atualizadoEm: payload.quando,
                    }
                  : f,
              ),
            );

            // Alerta visual de novo check-in
            setAlertaRecente({
              texto: `${payload.fornecedorNome}: status atualizado para "${payload.rotuloEtapa}"`,
            });
            setTimeout(() => setAlertaRecente(null), 5000);
          },
        );
      } catch {
        // Falha tolerante do socket
      }
    }

    void conectar();

    return () => {
      encerrado = true;
      if (socket) socket.disconnect();
    };
  }, []);

  // Marcar tarefa como feita / pendente
  const alternarTarefa = (tarefaId: string, statusAtual: string) => {
    const concluida = statusAtual !== 'CONCLUIDA';
    setTarefas((prev) =>
      prev.map((t) => (t.id === tarefaId ? { ...t, status: concluida ? 'CONCLUIDA' : 'PENDENTE' } : t)),
    );

    startTransition(async () => {
      await alternarStatusTarefaDiaD(dadosIniciais.evento.id, tarefaId, concluida);
    });
  };

  // Alterar etapa de fornecedor pelo organizador
  const mudarEtapaFornecedor = (contratacaoId: string, novaEtapa: EtapaDiaD) => {
    setFornecedores((prev) =>
      prev.map((f) =>
        f.contratacaoId === contratacaoId
          ? { ...f, etapaAtual: novaEtapa, rotuloEtapa: ROTULOS_ETAPA_DIA_D[novaEtapa] }
          : f,
      ),
    );

    startTransition(async () => {
      await atualizarStatusFornecedorDiaD(dadosIniciais.evento.id, contratacaoId, novaEtapa);
    });
  };

  const totalPresentes = fornecedores.filter(
    (f) => f.etapaAtual && ['CHEGOU', 'MONTANDO', 'PRONTO', 'FINALIZADO'].includes(f.etapaAtual),
  ).length;

  const totalProntos = fornecedores.filter((f) => f.etapaAtual === 'PRONTO').length;
  const totalTarefasConcluidas = tarefas.filter((t) => t.status === 'CONCLUIDA').length;

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-lg flex-col bg-combina-background pb-28 text-combina-text">
      {/* Topo / Header da Central */}
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-combina-border-light bg-combina-surface/90 px-4 py-3 backdrop-blur-md dark:bg-combina-surface/85">
        <div className="flex items-center gap-3">
          <Link
            href={`/organizador/eventos/${dadosIniciais.evento.id}`}
            className="flex size-10 items-center justify-center rounded-xl bg-combina-background text-combina-text transition-colors hover:bg-combina-border-light"
            aria-label="Voltar para a página do evento"
          >
            <Icone nome="seta" tamanho={18} className="rotate-180" />
          </Link>
          <div className="min-w-0">
            <span className="flex items-center gap-1.5 text-xs font-bold text-combina-warning-text">
              <span className="size-2 motion-safe:animate-ping rounded-full bg-combina-serpentina" />
              Modo Dia D
            </span>
            <h1 className="font-display truncate text-base font-bold text-combina-text sm:text-lg">
              {dadosIniciais.evento.nome}
            </h1>
          </div>
        </div>

        <div className="flex flex-col items-end">
          <span className="text-xl font-bold tabular-nums tracking-tight text-combina-text sm:text-2xl">
            {horaAtual || '--:--:--'}
          </span>
          <span className="text-xs font-semibold text-combina-text-muted">
            Horário de Brasília
          </span>
        </div>
      </header>

      {/* Alerta de notificação recente */}
      {alertaRecente ? (
        <div className="animate-in fade-in slide-in-from-top fixed top-16 left-1/2 z-50 w-11/12 max-w-md -translate-x-1/2 rounded-2xl border-2 border-combina-warning-text/40 bg-combina-serpentina p-3.5 text-[#22163A] shadow-dropdown">
          <div className="flex items-center gap-2.5 text-sm font-bold">
            <Icone nome="sino" tamanho={18} />
            <span>{alertaRecente.texto}</span>
          </div>
        </div>
      ) : null}

      <main className="flex flex-col gap-5 p-4">
        {/* Banner de Próximo Marco */}
        <section
          aria-label="Próximo marco do cronograma"
          className="relative overflow-hidden rounded-3xl border-2 border-combina-warning-text/40 bg-combina-warning-bg p-5 backdrop-blur-xl"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-combina-warning-text">
              <Icone nome="relogio" tamanho={16} /> Próximo Marco
            </div>
            {dadosIniciais.cronograma.length > 0 ? (
              <button
                type="button"
                onClick={() => setCronogramaAberto(!cronogramaAberto)}
                className="text-xs font-bold text-combina-warning-text underline hover:text-combina-warning-text"
              >
                {cronogramaAberto ? 'Fechar linha do tempo' : 'Ver cronograma'}
              </button>
            ) : null}
          </div>

          <div className="mt-3">
            {dadosIniciais.proximoMarco ? (
              <>
                <p className="text-2xl font-bold tracking-tight text-combina-text sm:text-3xl">
                  {dadosIniciais.proximoMarco.frase}
                </p>
                <p className="mt-1 text-sm font-semibold text-combina-text-muted">
                  Previsto para {formatarData(dadosIniciais.proximoMarco.horario)}
                </p>
              </>
            ) : (
              <p className="text-lg font-bold text-combina-text">
                Nenhum marco programado para este momento.
              </p>
            )}
          </div>

          {/* Acordeão do cronograma completo */}
          {cronogramaAberto && dadosIniciais.cronograma.length > 0 ? (
            <div className="mt-4 border-t border-combina-warning-text/40 pt-4">
              <h3 className="font-display mb-2 text-xs font-bold text-combina-text-muted">
                Linha do Tempo
              </h3>
              <ul className="flex flex-col divide-y divide-amber-500/10">
                {dadosIniciais.cronograma.map((item) => (
                  <li key={item.id} className="flex items-center justify-between py-2 text-sm">
                    <span className="font-bold text-combina-text">{item.atividade}</span>
                    <span className="tabular-nums font-semibold text-combina-text-muted">
                      {new Intl.DateTimeFormat('pt-BR', {
                        timeZone: 'America/Sao_Paulo',
                        hour: '2-digit',
                        minute: '2-digit',
                      }).format(new Date(item.inicio))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>

        {/* Estatísticas Rápidas */}
        <section aria-label="Estatísticas do dia" className="grid grid-cols-3 gap-2.5">
          <div className="flex flex-col rounded-2xl border border-combina-border-light bg-combina-surface p-3 text-center shadow-xs">
            <span className="text-2xl font-bold tracking-tight text-combina-text">
              {dadosIniciais.convidados.confirmados}
            </span>
            <span className="text-xs font-semibold text-combina-text-muted">
              Convidados
            </span>
          </div>

          <div className="flex flex-col rounded-2xl border border-combina-border-light bg-combina-surface p-3 text-center shadow-xs">
            <span className="text-2xl font-bold tracking-tight text-combina-success-text">
              {totalPresentes}/{fornecedores.length}
            </span>
            <span className="text-xs font-semibold text-combina-text-muted">
              Fornecedores
            </span>
          </div>

          <div className="flex flex-col rounded-2xl border border-combina-border-light bg-combina-surface p-3 text-center shadow-xs">
            <span className="text-2xl font-bold tracking-tight text-combina-warning-text">
              {totalTarefasConcluidas}/{tarefas.length}
            </span>
            <span className="text-xs font-semibold text-combina-text-muted">
              Tarefas
            </span>
          </div>
        </section>

        {/* Fornecedores Contratados */}
        <section aria-labelledby="titulo-fornecedores" className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 id="titulo-fornecedores" className="font-display text-lg font-bold tracking-tight text-combina-text">
              Fornecedores do Evento
            </h2>
            <span className="text-xs font-bold text-combina-text-muted">
              {totalProntos} de {fornecedores.length} prontos
            </span>
          </div>

          {fornecedores.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-combina-border-focus p-6 text-center text-sm text-combina-text-muted">
              Nenhum fornecedor contratado para este evento.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {fornecedores.map((forn) => {
                const cor = forn.etapaAtual ? CORES_STATUS[forn.etapaAtual] : null;

                return (
                  <article
                    key={forn.contratacaoId}
                    data-testid={`card-fornecedor-${forn.contratacaoId}`}
                    className={`flex flex-col gap-3 rounded-2xl border-2 p-4 transition-all ${
                      cor ? cor.border : 'border-combina-border-base dark:border-combina-border-light'
                    } bg-combina-surface shadow-sm`}
                  >
                    {/* Cabeçalho do Cartão */}
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="text-xs font-bold text-combina-primary">
                          {forn.tituloServico || forn.categoria}
                        </span>
                        <h3 className="font-display text-base font-bold text-combina-text sm:text-lg">
                          {forn.nomeComercial}
                        </h3>
                        {forn.horarioCombinado ? (
                          <p className="text-xs text-combina-text-muted">
                            Horário combinado: <strong>{forn.horarioCombinado}</strong>
                          </p>
                        ) : null}
                      </div>

                      {/* Status */}
                      {forn.etapaAtual ? (
                        <span
                          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${cor?.badge}`}
                        >
                          <span className="size-1.5 rounded-full bg-white motion-safe:animate-pulse" />
                          {ROTULOS_ETAPA_DIA_D[forn.etapaAtual]}
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center rounded-full border border-dashed border-combina-border-focus px-3 py-1 text-xs font-bold text-combina-text-muted">
                          Pendente
                        </span>
                      )}
                    </div>

                    {/* Botões de Ação Rápida */}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      {forn.telefone ? (
                        <a
                          href={`tel:${forn.telefone}`}
                          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-combina-success-text px-3 text-sm font-bold text-combina-surface hover:brightness-110 active:scale-95"
                          aria-label={`Ligar para ${forn.nomeComercial}`}
                        >
                          <Icone nome="aparelho" tamanho={18} /> Ligar
                        </a>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-combina-border-light px-3 text-sm font-bold text-combina-text-muted opacity-60"
                        >
                          Sem telefone
                        </button>
                      )}

                      {forn.solicitacaoId ? (
                        <Link
                          href={`/organizador/solicitacoes/${forn.solicitacaoId}#chat`}
                          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border-2 border-combina-border-base bg-combina-background px-3 text-sm font-bold text-combina-text hover:bg-combina-border-light active:scale-95 dark:border-combina-border-light"
                        >
                          <Icone nome="mensagem" tamanho={18} /> Abrir Chat
                        </Link>
                      ) : (
                        <span />
                      )}
                    </div>

                    {/* Ações do organizador: alterar status ou relatar problema */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-combina-border-light/60 pt-3">
                      <div className="flex flex-wrap gap-1.5">
                        {ETAPAS_ORDEM.map((etapa) => (
                          <button
                            key={etapa}
                            type="button"
                            disabled={forn.etapaAtual === 'FINALIZADO' || forn.etapaAtual === etapa}
                            onClick={() => mudarEtapaFornecedor(forn.contratacaoId, etapa)}
                            className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${
                              forn.etapaAtual === etapa
                                ? 'bg-combina-primary text-combina-on-primary shadow-xs'
                                : 'bg-combina-background text-combina-text hover:bg-combina-border-light disabled:opacity-40'
                            }`}
                          >
                            {ROTULOS_ETAPA_DIA_D[etapa]}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setFornecedorOcorrencia(forn);
                          setModalOcorrenciaAberta(true);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-bold text-combina-danger-text hover:underline"
                      >
                        <Icone nome="alerta" tamanho={14} /> Algo deu errado
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Checklist do Dia */}
        <section aria-labelledby="titulo-checklist" className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 id="titulo-checklist" className="font-display text-lg font-bold tracking-tight text-combina-text">
              Checklist do Dia
            </h2>
            <span className="text-xs font-bold text-combina-text-muted">
              {totalTarefasConcluidas} de {tarefas.length} concluídas
            </span>
          </div>

          {tarefas.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-combina-border-focus p-6 text-center text-sm text-combina-text-muted">
              Nenhuma tarefa cadastrada no checklist.
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {tarefas.map((tarefa) => {
                const feita = tarefa.status === 'CONCLUIDA';

                return (
                  <li
                    key={tarefa.id}
                    onClick={() => alternarTarefa(tarefa.id, tarefa.status)}
                    className={`flex cursor-pointer items-center gap-3 rounded-2xl border p-3.5 transition-all ${
                      feita
                        ? 'border-combina-success-text/30 bg-combina-success-bg text-combina-text-muted line-through'
                        : 'border-combina-border-base bg-combina-surface text-combina-text hover:border-combina-warning-text/40'
                    }`}
                  >
                    <span
                      className={`flex size-6 shrink-0 items-center justify-center rounded-lg border-2 transition-all ${
                        feita
                          ? 'border-combina-success-text/30 bg-combina-success-text text-combina-surface'
                          : 'border-combina-border-focus bg-combina-background'
                      }`}
                    >
                      {feita ? <Icone nome="check" tamanho={14} /> : null}
                    </span>

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold">{tarefa.titulo}</p>
                      {tarefa.responsavelNome ? (
                        <p className="text-xs text-combina-text-muted">
                          Responsável: {tarefa.responsavelNome}
                        </p>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>

      {/* Botão Flutuante Inferior "Algo deu errado" */}
      <div className="fixed bottom-4 left-1/2 z-30 w-11/12 max-w-md -translate-x-1/2">
        <button
          type="button"
          onClick={() => {
            if (fornecedores.length > 0 && !fornecedorOcorrencia) {
              setFornecedorOcorrencia(fornecedores[0]);
            }
            setModalOcorrenciaAberta(true);
          }}
          className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-combina-danger-text px-5 text-base font-bold text-combina-surface hover:brightness-110 active:scale-98"
        >
          <Icone nome="alerta" tamanho={22} />
          Algo deu errado no evento
        </button>
      </div>

      {/* Modal / Folha de Ocorrência Rápida */}
      {modalOcorrenciaAberta ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4">
          <div className="animate-in slide-in-from-bottom flex max-h-[90vh] w-full max-w-lg flex-col overflow-y-auto rounded-t-3xl bg-combina-surface p-6 sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-combina-border-light pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-combina-text">Relatar Problema</h3>
                <p className="text-xs text-combina-text-muted">
                  Abra uma ocorrência para acionar o suporte e congelar o repasse.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOcorrenciaAberta(false)}
                className="flex size-9 items-center justify-center rounded-xl bg-combina-background text-combina-text hover:bg-combina-border-light"
                aria-label="Fechar"
              >
                <Icone nome="fechar" tamanho={18} />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-4">
              {fornecedores.length > 1 ? (
                <div>
                  <label className="mb-1 block text-xs font-bold text-combina-text-muted">
                    Qual fornecedor apresentou problema?
                  </label>
                  <select
                    value={fornecedorOcorrencia?.contratacaoId ?? ''}
                    onChange={(e) => {
                      const escolhido = fornecedores.find((f) => f.contratacaoId === e.target.value);
                      if (escolhido) setFornecedorOcorrencia(escolhido);
                    }}
                    className="w-full rounded-xl border border-combina-border-base bg-combina-background p-3 text-sm font-bold text-combina-text"
                  >
                    {fornecedores.map((f) => (
                      <option key={f.contratacaoId} value={f.contratacaoId}>
                        {f.nomeComercial} ({f.tituloServico || f.categoria})
                      </option>
                    ))}
                  </select>
                </div>
              ) : fornecedorOcorrencia ? (
                <div className="rounded-xl bg-combina-background p-3 text-sm">
                  Fornecedor: <strong>{fornecedorOcorrencia.nomeComercial}</strong>
                </div>
              ) : null}

              {fornecedorOcorrencia ? (
                <FormOcorrencia
                  acao={abrirOcorrencia.bind(null, 'organizador', fornecedorOcorrencia.contratacaoId)}
                />
              ) : (
                <p className="text-sm text-combina-text-muted">
                  Nenhum fornecedor disponível para registrar ocorrência.
                </p>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
