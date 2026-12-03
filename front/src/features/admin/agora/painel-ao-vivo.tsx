'use client';

import { useActionState, useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { obterTicketSocket } from '@/features/chat/actions';
import { CartaoNumero, Secao, Selo, Vazio } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { atualizarAoVivoAgora, pausarFornecedorAgora } from './actions';
import type { FornecedorAberto, PainelAoVivoDados } from './tipos';

interface Props {
  dadosIniciais: PainelAoVivoDados;
}

const formatarStatusPedido = (status: string): { rotulo: string; cor: 'amarelo' | 'verde' | 'azul' | 'cinza' | 'vermelho' } => {
  switch (status) {
    case 'AGUARDANDO':
      return { rotulo: 'Aguardando fornecedor', cor: 'amarelo' };
    case 'ACEITO':
      return { rotulo: 'Aceito', cor: 'azul' };
    case 'PREPARANDO':
      return { rotulo: 'Em preparação', cor: 'azul' };
    case 'PRONTO':
      return { rotulo: 'Pronto / Aguardando', cor: 'azul' };
    case 'A_CAMINHO':
      return { rotulo: 'A caminho', cor: 'azul' };
    case 'CONCLUIDO':
      return { rotulo: 'Concluído', cor: 'verde' };
    case 'RECUSADO':
      return { rotulo: 'Recusado', cor: 'vermelho' };
    case 'EXPIRADO':
      return { rotulo: 'Expirado', cor: 'cinza' };
    case 'CANCELADO':
      return { rotulo: 'Cancelado', cor: 'vermelho' };
    default:
      return { rotulo: status, cor: 'cinza' };
  }
};

function FormPausarFornecedor({
  fornecedor,
  aoConcluir,
}: {
  fornecedor: FornecedorAberto;
  aoConcluir: () => void;
}) {
  const [estado, acao, pendente] = useActionState(
    async (_: unknown, formData: FormData) => {
      const res = await pausarFornecedorAgora(fornecedor.id, {}, formData);
      if (!res.erro) {
        aoConcluir();
      }
      return res;
    },
    null,
  );

  return (
    <form action={acao} className="flex flex-col gap-3 rounded-2xl border border-combina-danger-text/25 bg-combina-danger-bg p-4 text-sm">
      <div className="flex items-center justify-between">
        <span className="font-bold text-combina-danger-dark">
          Pausar {fornecedor.nomeComercial} no Agora
        </span>
        <button
          type="button"
          onClick={aoConcluir}
          className="text-xs font-semibold text-combina-text-muted hover:text-combina-dark"
        >
          Cancelar
        </button>
      </div>
      <p className="text-xs text-combina-danger-dark">
        Isso fechará a disponibilidade imediata do fornecedor e enviará uma notificação preventiva à conta dele.
      </p>
      <label className="flex flex-col gap-1">
        <span className="text-xs font-semibold text-combina-dark">Motivo da pausa (opcional)</span>
        <input
          name="motivo"
          type="text"
          maxLength={300}
          placeholder="Ex.: Atraso reincidente ou problemas de estoque"
          className="rounded-xl border border-combina-border-focus bg-white px-3 py-2 text-sm text-combina-dark focus:outline-none focus:ring-2 focus:ring-combina-primary"
        />
      </label>
      {estado?.erro ? <p className="text-xs font-bold text-combina-danger-text">{estado.erro}</p> : null}
      {estado?.mensagem ? <p className="text-xs font-bold text-combina-success-text">{estado.mensagem}</p> : null}
      <button
        type="submit"
        disabled={pendente}
        className="inline-flex min-h-10 items-center justify-center rounded-full bg-combina-danger-text px-4 py-2 font-bold text-combina-surface transition hover:bg-combina-danger-dark disabled:opacity-50"
      >
        {pendente ? 'Pausando...' : 'Confirmar e pausar Agora'}
      </button>
    </form>
  );
}

export function PainelAoVivo({ dadosIniciais }: Props) {
  const [dados, setDados] = useState<PainelAoVivoDados>(dadosIniciais);
  const [fornecedorParaPausar, setFornecedorParaPausar] = useState<FornecedorAberto | null>(null);
  const [ultimaAtualizacao, setUltimaAtualizacao] = useState<Date>(new Date());

  const recarregar = async () => {
    const novos = await atualizarAoVivoAgora();
    if (novos) {
      setDados(novos);
      setUltimaAtualizacao(new Date());
    }
  };

  useEffect(() => {
    // 1. Inicia conexão Socket.io autenticada com ticket de uso único (funciona cross-domain sem cookie de terceiro)
    let encerrado = false;
    let socket: Socket | null = null;

    async function conectar() {
      try {
        const primeiro = await obterTicketSocket();
        if (encerrado || !primeiro.ok) return;
        let ticketInicial: string | null = primeiro.ticket;
        socket = io(primeiro.url || undefined, {
          path: '/socket.io',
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
            void obterTicketSocket().then((r) => entregar(r.ok ? { ticket: r.ticket } : {}));
          },
        });

        socket.on('agora:pedido', () => {
          void recarregar();
        });

        socket.on('agora:chamado', () => {
          void recarregar();
        });
      } catch {
        // Ignora falhas de socket em ambientes sem gateway
      }
    }

    void conectar();

    // 2. Polling suave como garantia a cada 8 segundos
    const intervalo = setInterval(() => {
      void recarregar();
    }, 8000);

    return () => {
      encerrado = true;
      clearInterval(intervalo);
      if (socket) {
        socket.disconnect();
      }
    };
  }, []);

  const pedidosEmAlerta = dados.pedidosHoje.recentes.filter((p) => p.alertaAtraso);

  return (
    <div className="flex flex-col gap-6">
      {/* Indicador de status ao vivo */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-combina-text-subtle">
        <div className="flex items-center gap-2 font-semibold">
          <span className="relative flex size-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-combina-success-text opacity-75" />
            <span className="relative inline-flex size-2.5 rounded-full bg-combina-success-text" />
          </span>
          Painel conectado ao vivo · Atualizado às{' '}
          {/* Hora do servidor e do navegador diferem em segundos: sem aviso de hidratação (React #418). */}
          <time suppressHydrationWarning dateTime={ultimaAtualizacao.toISOString()}>{ultimaAtualizacao.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo' })}</time>
        </div>
        <button
          type="button"
          onClick={() => void recarregar()}
          className="inline-flex items-center gap-1.5 font-bold text-combina-primary hover:underline"
        >
          <Icone nome="check" tamanho={14} /> Atualizar agora
        </button>
      </div>

      {/* Banner de alerta crítico para pedidos aguardando há mais de 5 minutos */}
      {pedidosEmAlerta.length > 0 ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border-2 border-combina-danger-text/50 bg-combina-danger-bg p-4 text-combina-danger-dark md:p-5"
        >
          <div className="flex items-center gap-2.5 font-extrabold">
            <span className="rounded-full bg-combina-danger-text p-1 text-combina-surface">
              <Icone nome="alerta" tamanho={18} />
            </span>
            <span className="text-base md:text-lg">
              Atenção: {pedidosEmAlerta.length} {pedidosEmAlerta.length === 1 ? 'pedido' : 'pedidos'} aguardando confirmação há mais de 5 minutos!
            </span>
          </div>
          <p className="text-sm text-combina-danger-dark">
            Estes pedidos correm risco iminente de expiração por falta de resposta do fornecedor:
          </p>
          <ul className="flex flex-col gap-2">
            {pedidosEmAlerta.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-combina-surface/80 p-2.5 text-xs font-semibold text-combina-danger-dark"
              >
                <span>
                  <strong>#{p.codigoCurto}</strong> · Fornecedor: <strong>{p.fornecedorNome}</strong> · Cliente: {p.clienteNome} ({p.bairroNome ?? 'Sem bairro'})
                </span>
                <span className="rounded-full bg-combina-danger-text px-2.5 py-0.5 font-bold text-combina-surface tabular-nums">
                  Aguardando há {p.minutosAguardando} min
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Cards de Resumo */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <CartaoNumero
          rotulo="Fornecedores abertos"
          valor={dados.fornecedoresAbertos.length}
          detalhe="Disponíveis para pedidos imediatos"
          cor="verde"
        />
        <CartaoNumero
          rotulo="Pedidos hoje"
          valor={dados.pedidosHoje.total}
          detalhe={`${dados.pedidosHoje.porStatus.AGUARDANDO ?? 0} aguardando aceite`}
          cor={pedidosEmAlerta.length > 0 ? 'vermelho' : 'azul'}
        />
        <CartaoNumero
          rotulo="Chamados ativos"
          valor={dados.chamadosEmAndamento.length}
          detalhe="Na praça recebendo lances"
          cor="amarelo"
        />
        <CartaoNumero
          rotulo="Pedidos em alerta"
          valor={pedidosEmAlerta.length}
          detalhe="Mais de 5 min sem resposta"
          cor={pedidosEmAlerta.length > 0 ? 'vermelho' : 'cinza'}
        />
      </div>

      {/* Seção 1: Pedidos ao vivo hoje */}
      <Secao
        titulo={`Pedidos de hoje (${dados.pedidosHoje.total})`}
        descricao="Acompanhamento em tempo real do fluxo de pedidos do Combina Agora."
      >
        {dados.pedidosHoje.recentes.length === 0 ? (
          <Vazio icone="caixa">Nenhum pedido realizado hoje até o momento.</Vazio>
        ) : (
          <div tabIndex={0} role="region" aria-label="Tabela de pedidos de hoje" className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-combina-primary">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-combina-border-focus text-xs font-bold text-combina-text-subtle">
                <tr>
                  <th className="py-2.5 pr-3">Código</th>
                  <th className="py-2.5 pr-3">Fornecedor</th>
                  <th className="py-2.5 pr-3">Cliente</th>
                  <th className="py-2.5 pr-3">Bairro</th>
                  <th className="py-2.5 pr-3">Total</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Espera</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-combina-border-light">
                {dados.pedidosHoje.recentes.map((p) => {
                  const infoStatus = formatarStatusPedido(p.status);
                  return (
                    <tr
                      key={p.id}
                      className={`hover:bg-combina-background/50 ${p.alertaAtraso ? 'bg-combina-danger-bg' : ''}`}
                    >
                      <td className="py-3 pr-3 font-mono font-bold text-combina-dark">
                        #{p.codigoCurto}
                      </td>
                      <td className="py-3 pr-3 font-semibold text-combina-dark">
                        {p.fornecedorNome}
                      </td>
                      <td className="py-3 pr-3 text-combina-text-subtle">
                        {p.clienteNome}
                      </td>
                      <td className="py-3 pr-3 text-combina-text-muted">
                        {p.bairroNome ?? '—'}
                      </td>
                      <td className="py-3 pr-3 font-semibold tabular-nums text-combina-dark">
                        {p.total}
                      </td>
                      <td className="py-3 pr-3">
                        <Selo cor={infoStatus.cor}>{infoStatus.rotulo}</Selo>
                      </td>
                      <td className="py-3 text-right tabular-nums">
                        {p.alertaAtraso ? (
                          <span className="inline-flex items-center gap-1 font-bold text-combina-danger-text">
                            <Icone nome="alerta" tamanho={14} />
                            {p.minutosAguardando} min!
                          </span>
                        ) : p.minutosAguardando !== undefined ? (
                          <span className="text-combina-text-muted">{p.minutosAguardando} min</span>
                        ) : (
                          <span className="text-combina-text-muted">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Secao>

      {/* Seção 2: Fornecedores abertos agora */}
      <Secao
        titulo={`Fornecedores abertos agora (${dados.fornecedoresAbertos.length})`}
        descricao="Fornecedores com disponibilidade aberta no modo Agora no momento."
      >
        {dados.fornecedoresAbertos.length === 0 ? (
          <Vazio icone="loja">Nenhum fornecedor com disponibilidade aberta no momento.</Vazio>
        ) : (
          <div className="flex flex-col gap-3">
            {fornecedorParaPausar ? (
              <FormPausarFornecedor
                fornecedor={fornecedorParaPausar}
                aoConcluir={() => {
                  setFornecedorParaPausar(null);
                  void recarregar();
                }}
              />
            ) : null}

            <div tabIndex={0} role="region" aria-label="Tabela de fornecedores abertos agora" className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-combina-primary">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-combina-border-focus text-xs font-bold text-combina-text-subtle">
                  <tr>
                    <th className="py-2.5 pr-3">Fornecedor</th>
                    <th className="py-2.5 pr-3">Bairro</th>
                    <th className="py-2.5 pr-3">Carga / Capacidade</th>
                    <th className="py-2.5 pr-3">Aberto até</th>
                    <th className="py-2.5 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-combina-border-light">
                  {dados.fornecedoresAbertos.map((f) => (
                    <tr key={f.id} className="hover:bg-combina-background/50">
                      <td className="py-3 pr-3 font-bold text-combina-dark">
                        {f.nomeComercial}
                      </td>
                      <td className="py-3 pr-3 text-combina-text-subtle">
                        {f.bairroNome ?? '—'}
                      </td>
                      <td className="py-3 pr-3 tabular-nums">
                        <span className="font-semibold text-combina-dark">
                          {f.pedidosEmAndamento}
                        </span>{' '}
                        de {f.capacidade} pedidos simultâneos
                      </td>
                      <td className="py-3 pr-3 tabular-nums text-combina-text-muted">
                        {f.abertoAte ? new Date(f.abertoAte).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }) : 'Indeterminado'}
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setFornecedorParaPausar(f)}
                          className="rounded-full border border-combina-danger-text/40 px-3 py-1 text-xs font-bold text-combina-danger-text transition hover:bg-combina-danger-bg"
                        >
                          Pausar Agora
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Secao>

      {/* Seção 3: Chamados em andamento */}
      <Secao
        titulo={`Chamados em andamento (${dados.chamadosEmAndamento.length})`}
        descricao="Chamados broadcast lançados por organizadores que estão recebendo respostas."
      >
        {dados.chamadosEmAndamento.length === 0 ? (
          <Vazio icone="inbox">Nenhum chamado aberto recebendo propostas no momento.</Vazio>
        ) : (
          <div tabIndex={0} role="region" aria-label="Tabela de chamados em andamento" className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-combina-primary">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-combina-border-focus text-xs font-bold text-combina-text-subtle">
                <tr>
                  <th className="py-2.5 pr-3">Código</th>
                  <th className="py-2.5 pr-3">Cliente</th>
                  <th className="py-2.5 pr-3">Categoria</th>
                  <th className="py-2.5 pr-3">Respostas</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Criado em</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-combina-border-light">
                {dados.chamadosEmAndamento.map((c) => (
                  <tr key={c.id} className="hover:bg-combina-background/50">
                    <td className="py-3 pr-3 font-mono font-bold text-combina-dark">
                      #{c.codigoCurto}
                    </td>
                    <td className="py-3 pr-3 font-semibold text-combina-dark">
                      {c.clienteNome}
                    </td>
                    <td className="py-3 pr-3 text-combina-text-subtle">
                      {c.categoria}
                    </td>
                    <td className="py-3 pr-3 tabular-nums font-semibold text-combina-dark">
                      {c.totalRespostas} {c.totalRespostas === 1 ? 'proposta' : 'propostas'}
                    </td>
                    <td className="py-3 pr-3">
                      <Selo cor="amarelo">{c.status}</Selo>
                    </td>
                    <td className="py-3 text-right tabular-nums text-combina-text-muted">
                      {new Date(c.criadoEm).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Secao>
    </div>
  );
}
