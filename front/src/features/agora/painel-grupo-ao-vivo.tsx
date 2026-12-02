'use client';

import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { io, type Socket } from 'socket.io-client';
import { obterTicketSocket } from '@/features/chat/actions';
import { Icone } from '@/components/ui/icones';
import { formatarBRL } from '@/lib/formatar';
import type {
  AtualizarDivisaoDTO,
  GrupoAgora,
  ItemDivisaoManual,
  ResumoReembolso,
} from '@/types/agora-grupo';
import { calcularQuantidades } from './calculadora';
import {
  calcularDivisaoIgual,
  gerarResumoReembolso,
  validarDivisaoManual,
} from './divisao';
import { atualizarDivisaoGrupoAgora, buscarGrupoAgora } from './actions';

interface Props {
  grupoInicial: GrupoAgora;
  resumoReembolsoInicial?: ResumoReembolso | null;
}

export function PainelGrupoAoVivo({
  grupoInicial,
  resumoReembolsoInicial,
}: Props) {
  const [grupo, setGrupo] = useState<GrupoAgora>(grupoInicial);
  const [horasEvento, setHorasEvento] = useState(3);
  const [copiado, setCopiado] = useState(false);
  const [modoManual, setModoManual] = useState(false);
  const [itensManual, setItensManual] = useState<Record<string, { valor: string; acertou: boolean }>>(() => {
    const estadoInicial: Record<string, { valor: string; acertou: boolean }> = {};
    const confirmadosIniciais = grupoInicial.participantes.filter((p) => p.presenca === 'VOU');
    const totalInicial = parseFloat(grupoInicial.totalPedido ?? '120.00') || 120;
    const divisaoIgual = calcularDivisaoIgual(totalInicial, confirmadosIniciais);
    const mapaIgual = new Map(divisaoIgual.map((d) => [d.participanteId, d.valorSugerido]));

    for (const p of grupoInicial.participantes) {
      estadoInicial[p.id] = {
        valor: p.valorIndividual ?? mapaIgual.get(p.id) ?? '0.00',
        acertou: Boolean(p.acertou),
      };
    }
    return estadoInicial;
  });
  const [mensagemSucesso, setMensagemSucesso] = useState<string | null>(null);
  const [mensagemErro, setMensagemErro] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const totalBase = parseFloat(grupo.totalPedido ?? '120.00') || 120;
  const confirmados = grupo.participantes.filter((p) => p.presenca === 'VOU');
  const talvez = grupo.participantes.filter((p) => p.presenca === 'TALVEZ');
  const naoVao = grupo.participantes.filter((p) => p.presenca === 'NAO_VOU');

  // Socket ao vivo (ticket de uso único pelo BFF, sem cookie de terceiro)
  useEffect(() => {
    let encerrado = false;
    let socket: Socket | null = null;

    async function conectar() {
      try {
        const primeiro = await obterTicketSocket();
        if (encerrado || !primeiro.ok) return;
        let ticketInicial: string | null = primeiro.ticket;
        socket = io(primeiro.url || undefined, {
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

        socket.on('connect', () => {
          socket?.emit('agora:grupo:entrar', { codigo: grupo.codigo });
        });

        // O evento só avisa o que mudou ({ acao, id, codigo, ...dados }), não traz o grupo inteiro:
        // busca o grupo de novo em vez de trocar o estado pela carga (que quebrava em participantes.filter).
        socket.on('agora:grupo', (evento: { id?: string } | null) => {
          if (evento?.id !== grupo.id) return;
          void buscarGrupoAgora(grupo.id).then((atualizado) => {
            if (!encerrado && atualizado) setGrupo(atualizado);
          });
        });
      } catch {
        // socket opcional
      }
    }

    void conectar();

    return () => {
      encerrado = true;
      socket?.disconnect();
    };
  }, [grupo.codigo, grupo.id]);

  // Link de convite
  const urlConvite = typeof window !== 'undefined'
    ? `${window.location.origin}/agora/convite/${grupo.codigo}`
    : `/agora/convite/${grupo.codigo}`;

  async function handleCompartilhar() {
    setCopiado(false);
    const textoMensagem = grupo.empresa
      ? `Happy Hour da ${grupo.nomeEmpresa || 'empresa'}! Confirma sua presença e vota onde pedir: ${urlConvite}`
      : `Bora pedir algo hoje? Vota aqui e confirma presença: ${urlConvite}`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: grupo.titulo,
          text: textoMensagem,
          url: urlConvite,
        });
        return;
      } catch {
        // Fallback para cópia
      }
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      await navigator.clipboard.writeText(urlConvite);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 3000);
    }
  }

  const textoWhatsApp = encodeURIComponent(
    grupo.empresa
      ? `🍻 Happy Hour da ${grupo.nomeEmpresa || 'empresa'}! Confirma sua presença e vota onde pedir:\n${urlConvite}`
      : `🍕 Bora pedir algo hoje? Vota aqui e confirma presença:\n${urlConvite}`,
  );

  // Calculadora de quantidades
  const quantidadesSugeridas = calcularQuantidades(
    confirmados.length > 0 ? confirmados.length : 1,
    horasEvento,
  );

  // Divisão da Conta
  const divisaoIgual = calcularDivisaoIgual(totalBase, confirmados);
  const listaItensManual: ItemDivisaoManual[] = confirmados.map((c) => ({
    participanteId: c.id,
    valor: itensManual[c.id]?.valor ?? '0.00',
    acertou: itensManual[c.id]?.acertou ?? false,
  }));
  const validacaoManual = validarDivisaoManual(totalBase, listaItensManual);

  function handleSalvarDivisao() {
    setMensagemErro(null);
    setMensagemSucesso(null);

    const itensParaSalvar: ItemDivisaoManual[] = confirmados.map((c) => {
      const v = modoManual
        ? itensManual[c.id]?.valor ?? '0.00'
        : divisaoIgual.find((d) => d.participanteId === c.id)?.valorSugerido ?? '0.00';
      return {
        participanteId: c.id,
        valor: v,
        acertou: itensManual[c.id]?.acertou ?? false,
      };
    });

    if (modoManual && !validacaoManual.valido) {
      setMensagemErro(
        `A soma dos valores (R$ ${validacaoManual.totalCalculado}) não bate com o total (R$ ${validacaoManual.totalEsperado}).`,
      );
      return;
    }

    startTransition(async () => {
      const dto: AtualizarDivisaoDTO = {
        manual: modoManual,
        itens: itensParaSalvar,
      };
      const r = await atualizarDivisaoGrupoAgora(grupo.id, dto);
      if (r.ok) {
        setMensagemSucesso('Divisão da conta salva com sucesso!');
        setTimeout(() => setMensagemSucesso(null), 3000);
      } else {
        setMensagemErro(r.erro ?? 'Erro ao salvar divisão.');
      }
    });
  }

  // Resumo de Reembolso
  const resumoCalculado: ResumoReembolso =
    resumoReembolsoInicial ??
    gerarResumoReembolso({
      nomeEmpresa: grupo.nomeEmpresa || 'Empresa',
      limitePorPessoa: grupo.limitePorPessoa,
      data: new Intl.DateTimeFormat('pt-BR').format(new Date(grupo.criadoEm)),
      local: 'São Paulo - SP',
      fornecedor: {
        nomeComercial: grupo.opcoes[0]?.fornecedor?.nomeComercial || 'Combina Fornecedores',
        cnpj: '12.345.678/0001-90',
      },
      itens: [
        {
          nome: 'Pedido Combina Agora (Itens selecionados)',
          quantidade: 1,
          precoUnitario: totalBase.toFixed(2),
          subtotal: totalBase.toFixed(2),
        },
      ],
      totalPedido: totalBase,
      participantesConfirmados: confirmados.map((c) => c.apelido),
    });

  const totalVotos = grupo.opcoes.reduce((acc, o) => acc + (o.totalVotos || 0), 0);

  return (
    <div className="flex flex-col gap-8">
      {/* Mensagens de Feedback */}
      {mensagemSucesso && (
        <div
          role="status"
          className="rounded-2xl bg-combina-success-bg p-4 text-sm font-semibold text-combina-success-text print:hidden"
        >
          {mensagemSucesso}
        </div>
      )}
      {mensagemErro && (
        <div
          role="alert"
          className="rounded-2xl bg-combina-danger-bg p-4 text-sm font-semibold text-combina-danger-text print:hidden"
        >
          {mensagemErro}
        </div>
      )}

      {/* Cartão de Compartilhamento do Link */}
      <section className="flex flex-col gap-4 rounded-3xl border border-combina-border-base bg-combina-surface p-6 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="font-display text-lg font-bold text-combina-dark">Link de convite público</h2>
            <p className="text-sm text-combina-text-subtle">
              Envie para a galera votar e confirmar presença:
            </p>
          </div>
          <span className="rounded-full bg-combina-background px-3 py-1 font-mono text-xs font-bold text-combina-dark">
            Código: {grupo.codigo}
          </span>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <input
            type="text"
            readOnly
            value={urlConvite}
            className="flex-1 rounded-2xl border border-combina-border-base bg-combina-background px-4 py-3 font-mono text-xs text-combina-dark select-all focus:outline-none"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCompartilhar}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full border border-combina-border-focus bg-combina-surface px-5 text-xs font-bold text-combina-dark transition hover:bg-combina-background sm:flex-initial"
            >
              <Icone nome="link" tamanho={16} />
              {copiado ? 'Copiado!' : 'Compartilhar / Copiar'}
            </button>
            <a
              href={`https://wa.me/?text=${textoWhatsApp}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-[#25D366] px-5 text-xs font-bold text-white transition hover:opacity-90 sm:flex-initial"
            >
              <Icone nome="mensagem" tamanho={16} />
              WhatsApp
            </a>
          </div>
        </div>
      </section>

      {/* Placar de Votos e Confirmados */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-2 print:hidden">
        {/* Votos das Opções */}
        <section className="flex flex-col gap-4 rounded-3xl border border-combina-border-base bg-combina-surface p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-combina-dark">Votos ({totalVotos})</h2>
            <span className="text-xs font-semibold text-combina-text-muted">
              Prazo: {grupo.prazoVotacaoMin} min
            </span>
          </div>

          {grupo.opcoes.length === 0 ? (
            <p className="text-xs text-combina-text-muted">Pedido único vinculado.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {grupo.opcoes.map((op) => {
                const percentual =
                  totalVotos > 0 ? Math.round(((op.totalVotos || 0) / totalVotos) * 100) : 0;
                return (
                  <div
                    key={op.id}
                    className="flex flex-col gap-1.5 rounded-2xl border border-combina-border-light bg-combina-background p-3.5"
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-bold text-combina-dark">{op.fornecedor.nomeComercial}</span>
                      <span className="text-xs font-bold text-combina-primary">
                        {percentual}% ({op.totalVotos || 0})
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-combina-border-light">
                      <div
                        className="h-full rounded-full bg-combina-primary transition-all duration-300"
                        style={{ width: `${percentual}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Lista de Confirmados */}
        <section className="flex flex-col gap-4 rounded-3xl border border-combina-border-base bg-combina-surface p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-combina-dark">
              Presenças ({confirmados.length} confirmados)
            </h2>
          </div>

          <div className="flex flex-col gap-2">
            {confirmados.length === 0 ? (
              <p className="text-xs text-combina-text-muted">Nenhum participante confirmou ainda.</p>
            ) : (
              <ul className="flex flex-col divide-y divide-combina-border-light text-xs">
                {confirmados.map((p) => (
                  <li key={p.id} className="flex items-center justify-between py-2">
                    <span className="font-bold text-combina-dark">{p.apelido}</span>
                    {p.preferencia && (
                      <span className="rounded-lg bg-combina-background px-2 py-0.5 text-combina-text-muted">
                        {p.preferencia}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {talvez.length > 0 && (
              <div className="mt-2 text-xs text-combina-warning-text">
                <strong>Talvez ({talvez.length}):</strong>{' '}
                {talvez.map((t) => t.apelido).join(', ')}
              </div>
            )}
            {naoVao.length > 0 && (
              <div className="text-xs text-combina-text-muted">
                <strong>Não vão ({naoVao.length}):</strong>{' '}
                {naoVao.map((n) => n.apelido).join(', ')}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Calculadora de Quantidades Sugeridas */}
      <section className="flex flex-col gap-4 rounded-3xl border border-combina-border-base bg-combina-surface p-6 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-combina-dark">
              Calculadora de Quantidades
            </h2>
            <p className="text-xs text-combina-text-muted">
              Estimativa sugerida para {confirmados.length || 1} pessoa(s) confirmada(s):
            </p>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-xs font-bold text-combina-text-subtle mr-1">Duração:</span>
            {[2, 3, 4, 5].map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHorasEvento(h)}
                className={`rounded-xl px-2.5 py-1 text-xs font-bold transition ${
                  horasEvento === h
                    ? 'bg-combina-primary text-combina-on-primary'
                    : 'bg-combina-background text-combina-text-muted hover:bg-combina-surface'
                }`}
              >
                {h}h
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {quantidadesSugeridas.map((item) => (
            <div
              key={item.item}
              className="flex flex-col gap-1 rounded-2xl border border-combina-border-light bg-combina-background p-3.5"
            >
              <span className="text-xs font-bold text-combina-text-muted">{item.item}</span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold text-combina-dark tabular-nums">
                  {item.quantidade}
                </span>
                <span className="text-xs font-bold text-combina-text-subtle">{item.unidade}</span>
              </div>
              <span className="text-[11px] text-combina-text-muted">{item.detalhe}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Divisão da Conta */}
      <section className="flex flex-col gap-5 rounded-3xl border border-combina-border-base bg-combina-surface p-6 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-combina-dark">Divisão da Conta</h2>
            <p className="text-xs text-combina-text-muted">
              Total do pedido:{' '}
              <strong className="text-combina-dark">{formatarBRL(totalBase.toFixed(2))}</strong>
            </p>
          </div>

          <div className="flex items-center gap-2 rounded-2xl bg-combina-background p-1">
            <button
              type="button"
              onClick={() => setModoManual(false)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                !modoManual
                  ? 'bg-combina-surface text-combina-dark'
                  : 'text-combina-text-muted'
              }`}
            >
              Por igual
            </button>
            <button
              type="button"
              onClick={() => setModoManual(true)}
              className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                modoManual
                  ? 'bg-combina-surface text-combina-dark'
                  : 'text-combina-text-muted'
              }`}
            >
              Manual
            </button>
          </div>
        </div>

        {confirmados.length === 0 ? (
          <p className="text-xs text-combina-text-muted">
            Aguardando confirmação de participantes para dividir a conta.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-combina-border-light text-combina-text-muted">
                    <th className="pb-2 font-bold">Participante</th>
                    <th className="pb-2 font-bold">Valor</th>
                    <th className="pb-2 text-right font-bold">Já acertou?</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-combina-border-light">
                  {confirmados.map((c) => {
                    const itemIgual = divisaoIgual.find((d) => d.participanteId === c.id);
                    const valorAtual = modoManual
                      ? itensManual[c.id]?.valor ?? '0.00'
                      : itemIgual?.valorSugerido ?? '0.00';
                    const acertou = itensManual[c.id]?.acertou ?? false;

                    return (
                      <tr key={c.id}>
                        <td className="py-2.5 font-bold text-combina-dark">{c.apelido}</td>
                        <td className="py-2.5">
                          {modoManual ? (
                            <input
                              type="text"
                              inputMode="decimal"
                              value={valorAtual}
                              onChange={(e) => {
                                const val = e.target.value;
                                setItensManual((prev) => ({
                                  ...prev,
                                  [c.id]: { valor: val, acertou: prev[c.id]?.acertou ?? false },
                                }));
                              }}
                              className="w-24 rounded-xl border border-combina-border-base bg-combina-background px-2.5 py-1 text-xs font-bold tabular-nums text-combina-dark focus:border-combina-primary focus:outline-none"
                            />
                          ) : (
                            <span className="font-bold tabular-nums text-combina-dark">
                              {formatarBRL(valorAtual)}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 text-right">
                          <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold">
                            <input
                              type="checkbox"
                              checked={acertou}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setItensManual((prev) => ({
                                  ...prev,
                                  [c.id]: {
                                    valor: prev[c.id]?.valor ?? valorAtual,
                                    acertou: checked,
                                  },
                                }));
                              }}
                              className="sr-only"
                            />
                            <span
                              className={`flex size-5 items-center justify-center rounded-md border text-xs ${
                                acertou
                                  ? 'border-combina-success-border bg-combina-success-bg text-combina-success-text'
                                  : 'border-combina-border-focus bg-combina-background text-transparent'
                              }`}
                            >
                              <Icone nome="check" tamanho={12} />
                            </span>
                            <span className="text-[11px] text-combina-text-subtle">
                              {acertou ? 'Pago' : 'Pendente'}
                            </span>
                          </label>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {modoManual && (
              <div
                className={`rounded-2xl p-3 text-xs font-bold ${
                  validacaoManual.valido
                    ? 'bg-combina-success-bg text-combina-success-text'
                    : 'bg-combina-danger-bg text-combina-danger-text'
                }`}
              >
                {validacaoManual.valido
                  ? 'A soma manual bate exatamente com o total do pedido! ✓'
                  : `Diferença: R$ ${validacaoManual.diferenca} (Calculado: R$ ${validacaoManual.totalCalculado} / Total: R$ ${validacaoManual.totalEsperado})`}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <button
                type="button"
                disabled={isPending || (modoManual && !validacaoManual.valido)}
                onClick={handleSalvarDivisao}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-combina-primary px-6 text-xs font-bold text-combina-on-primary transition hover:bg-combina-primary-dark disabled:opacity-50"
              >
                {isPending ? 'Salvando...' : 'Salvar divisão da conta'}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Resumo para Reembolso (Happy hour da empresa) */}
      {grupo.empresa && (
        <section
          id="resumo-reembolso"
          className="flex flex-col gap-6 rounded-3xl border border-combina-border-base bg-combina-surface p-6 print:m-0 print:border-0 print:bg-white print:p-0 print:shadow-none"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-combina-border-light pb-4">
            <div>
              <p className="text-sm font-semibold text-combina-primary-dark">Happy hour da empresa</p>
              <h2 className="font-display text-xl font-bold text-combina-dark">
                Resumo para Reembolso de Despesas
              </h2>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-combina-dark px-5 text-xs font-bold text-white transition hover:bg-combina-dark-surface print:hidden"
            >
              <Icone nome="documento" tamanho={16} />
              Imprimir / Salvar PDF
            </button>
          </div>

          <div className="grid gap-4 text-xs sm:grid-cols-2">
            <div>
              <p className="text-combina-text-muted">Empresa:</p>
              <p className="text-sm font-bold text-combina-dark">
                {resumoCalculado.nomeEmpresa}
              </p>
            </div>
            <div>
              <p className="text-combina-text-muted">Data do Evento:</p>
              <p className="text-sm font-bold text-combina-dark">{resumoCalculado.data}</p>
            </div>
            <div>
              <p className="text-combina-text-muted">Fornecedor / Estabelecimento:</p>
              <p className="text-sm font-bold text-combina-dark">
                {resumoCalculado.fornecedor.nomeComercial}
              </p>
              {resumoCalculado.fornecedor.cnpj && (
                <p className="text-combina-text-muted">
                  CNPJ: {resumoCalculado.fornecedor.cnpj}
                </p>
              )}
            </div>
            <div>
              <p className="text-combina-text-muted">Participantes Confirmados:</p>
              <p className="text-sm font-bold text-combina-dark">
                {resumoCalculado.totalConfirmados} pessoas
              </p>
              <p className="text-[11px] text-combina-text-muted">
                {resumoCalculado.participantesConfirmados.join(', ')}
              </p>
            </div>
          </div>

          {/* Tabela de Itens */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-combina-border-base font-bold text-combina-text-muted">
                  <th className="pb-2">Descrição</th>
                  <th className="pb-2 text-center">Qtd</th>
                  <th className="pb-2 text-right">Unitário</th>
                  <th className="pb-2 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-combina-border-light">
                {resumoCalculado.itens.map((it, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 font-bold text-combina-dark">{it.nome}</td>
                    <td className="py-2.5 text-center tabular-nums">{it.quantidade}</td>
                    <td className="py-2.5 text-right tabular-nums">{formatarBRL(it.precoUnitario)}</td>
                    <td className="py-2.5 text-right font-bold tabular-nums">
                      {formatarBRL(it.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totais do Reembolso */}
          <div className="flex flex-col gap-2 rounded-2xl bg-combina-background p-4 text-xs font-semibold print:border print:border-black/20">
            <div className="flex justify-between">
              <span className="text-combina-text-muted">Total do pedido:</span>
              <span className="font-bold text-combina-dark tabular-nums">
                {formatarBRL(resumoCalculado.totalPedido)}
              </span>
            </div>
            {resumoCalculado.limitePorPessoa && (
              <div className="flex justify-between text-combina-text-muted">
                <span>Limite por pessoa ({resumoCalculado.totalConfirmados}x):</span>
                <span>{formatarBRL(resumoCalculado.limitePorPessoa)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-combina-border-light pt-2 text-sm font-bold text-combina-success-text">
              <span>Valor reembolsável pela empresa:</span>
              <span className="tabular-nums">
                {formatarBRL(resumoCalculado.valorReembolsavel)}
              </span>
            </div>
            {parseFloat(resumoCalculado.valorExcedente) > 0 && (
              <div className="flex justify-between text-combina-danger-text">
                <span>Excedente (a ratear entre os confirmados):</span>
                <span className="tabular-nums">
                  {formatarBRL(resumoCalculado.valorExcedente)} (R${' '}
                  {resumoCalculado.excedentePorPessoa}/pessoa)
                </span>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Complementos recomendados para o pedido: "Que tal gelo?" */}
      <section aria-label="Complementos do Agora" className="flex flex-col gap-3 rounded-3xl border border-combina-border-focus bg-combina-surface p-6 print:hidden">
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-lg bg-combina-primary-light text-base">🧊</span>
          <div>
            <h3 className="font-display text-sm font-bold text-combina-dark">Que tal gelo, carvão ou bebidas geladas?</h3>
            <p className="text-xs text-combina-text-muted">Complemente o pedido do seu grupo com entrega rápida.</p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
          <Link
            href="/organizador/marketplace?categoria=BEBIDAS"
            className="flex items-center justify-between rounded-2xl border border-combina-border-light bg-combina-background p-3 text-xs font-bold text-combina-dark transition hover:border-combina-primary hover:bg-combina-primary-light/30"
          >
            <span>Bebidas e descartáveis</span>
            <Icone nome="seta" tamanho={14} className="text-combina-text-muted" />
          </Link>
          <Link
            href="/organizador/marketplace?categoria=BUFFET"
            className="flex items-center justify-between rounded-2xl border border-combina-border-light bg-combina-background p-3 text-xs font-bold text-combina-dark transition hover:border-combina-primary hover:bg-combina-primary-light/30"
          >
            <span>Petiscos e complementos</span>
            <Icone nome="seta" tamanho={14} className="text-combina-text-muted" />
          </Link>
        </div>
      </section>
    </div>
  );
}
