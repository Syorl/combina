'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { io, type Socket } from 'socket.io-client';
import { obterTicketSocketOpcional } from '@/features/chat/actions';
import { Icone } from '@/components/ui/icones';
import { SeloNota } from '@/components/ui/selo-nota';
import { formatarBRL } from '@/lib/formatar';
import type { ConvitePublico, PresencaParticipante } from '@/types/agora-grupo';
import {
  entrarConvitePublico,
  marcarPresencaConvite,
  sairConvitePublico,
  votarOpcaoConvite,
} from './actions';

interface Props {
  codigo: string;
  conviteInicial: ConvitePublico;
  temTokenCookie: boolean;
}

export function ConviteAoVivo({ codigo, conviteInicial, temTokenCookie }: Props) {
  const router = useRouter();
  const [convite, setConvite] = useState<ConvitePublico>(conviteInicial);
  // `router.refresh()` (depois de entrar, votar ou trocar apelido) traz um convite novo do servidor: adota-o.
  const [conviteAnterior, setConviteAnterior] = useState(conviteInicial);
  if (conviteAnterior !== conviteInicial) {
    setConviteAnterior(conviteInicial);
    setConvite(conviteInicial);
  }
  const [apelidoInput, setApelidoInput] = useState('');
  const [preferenciaInput, setPreferenciaInput] = useState(
    conviteInicial.meuParticipante?.preferencia ?? '',
  );
  const [segundosRestantes, setSegundosRestantes] = useState<number>(() => {
    const ms = new Date(conviteInicial.expiraEm).getTime() - Date.now();
    return Math.max(0, Math.floor(ms / 1000));
  });
  const [mensagemErro, setMensagemErro] = useState<string | null>(null);
  const [mensagemSucesso, setMensagemSucesso] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const meuParticipante = convite.meuParticipante;
  const estaAutenticado = temTokenCookie || Boolean(meuParticipante);
  const expirou = segundosRestantes <= 0;

  // Atualiza contagem regressiva a cada segundo
  useEffect(() => {
    const timer = setInterval(() => {
      const ms = new Date(convite.expiraEm).getTime() - Date.now();
      const s = Math.max(0, Math.floor(ms / 1000));
      setSegundosRestantes(s);
    }, 1000);
    return () => clearInterval(timer);
  }, [convite.expiraEm]);

  // Conexão via Socket.io autenticada por ticket quando o participante tem sessão (sem cookie de terceiro)
  useEffect(() => {
    let encerrado = false;
    let socket: Socket | null = null;

    async function conectar() {
      try {
        const primeiro = await obterTicketSocketOpcional();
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
            void obterTicketSocketOpcional().then((r) => entregar(r.ok ? { ticket: r.ticket } : {}));
          },
        });

        socket.on('connect', () => {
          socket?.emit('agora:grupo:entrar', { codigo });
        });

        socket.on('agora:grupo', (atualizado: ConvitePublico) => {
          if (atualizado && atualizado.codigo === codigo) {
            setConvite((prev) => ({
              ...prev,
              ...atualizado,
              meuParticipante: atualizado.meuParticipante ?? prev.meuParticipante,
            }));
          }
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
  }, [codigo]);

  function formatarTempo(s: number) {
    if (s <= 0) return 'Votação encerrada';
    const min = Math.floor(s / 60);
    const seg = s % 60;
    return `${min}:${seg.toString().padStart(2, '0')}`;
  }

  function handleEntrar(e: React.FormEvent) {
    e.preventDefault();
    setMensagemErro(null);
    if (!apelidoInput.trim()) {
      setMensagemErro('Digite seu nome ou apelido para participar.');
      return;
    }

    startTransition(async () => {
      const res = await entrarConvitePublico(codigo, apelidoInput);
      if (!res.ok) {
        setMensagemErro(res.erro ?? 'Erro ao entrar no grupo.');
      } else {
        setMensagemSucesso('Você entrou no grupo!');
        router.refresh();
      }
    });
  }

  function handleVotar(opcaoId: string) {
    if (expirou) return;
    setMensagemErro(null);
    startTransition(async () => {
      const res = await votarOpcaoConvite(codigo, opcaoId);
      if (!res.ok) {
        setMensagemErro(res.erro ?? 'Não foi possível registrar o voto.');
      } else {
        setConvite((prev) => {
          const novasOpcoes = prev.opcoes.map((op) => ({
            ...op,
            votos:
              op.id === opcaoId
                ? op.votos + (prev.meuParticipante?.opcaoVotadaId === op.id ? 0 : 1)
                : prev.meuParticipante?.opcaoVotadaId === op.id
                  ? Math.max(0, op.votos - 1)
                  : op.votos,
          }));
          return {
            ...prev,
            opcoes: novasOpcoes,
            meuParticipante: prev.meuParticipante
              ? { ...prev.meuParticipante, opcaoVotadaId: opcaoId }
              : null,
          };
        });
        setMensagemSucesso('Voto computado!');
      }
    });
  }

  function handlePresenca(presenca: PresencaParticipante) {
    setMensagemErro(null);
    startTransition(async () => {
      const res = await marcarPresencaConvite(codigo, presenca, preferenciaInput);
      if (!res.ok) {
        setMensagemErro(res.erro ?? 'Não foi possível atualizar a presença.');
      } else {
        setConvite((prev) => ({
          ...prev,
          meuParticipante: prev.meuParticipante
            ? { ...prev.meuParticipante, presenca, preferencia: preferenciaInput }
            : null,
          participantes: prev.participantes.map((p) =>
            p.id === prev.meuParticipante?.id
              ? { ...p, presenca, preferencia: preferenciaInput }
              : p,
          ),
        }));
        setMensagemSucesso('Presença atualizada!');
      }
    });
  }

  function handleSalvarPreferencia(e: React.FormEvent) {
    e.preventDefault();
    if (!meuParticipante?.presenca) {
      handlePresenca('VOU');
      return;
    }
    handlePresenca(meuParticipante.presenca);
  }

  const totalVotos = convite.opcoes.reduce((acc, o) => acc + (o.votos || 0), 0);
  const confirmados = convite.participantes.filter((p) => p.presenca === 'VOU');
  const talvez = convite.participantes.filter((p) => p.presenca === 'TALVEZ');
  const naoVao = convite.participantes.filter((p) => p.presenca === 'NAO_VOU');

  return (
    <div className="flex flex-col gap-6">
      {/* Mensagens de feedback */}
      {mensagemErro && (
        <div
          role="alert"
          className="rounded-2xl bg-combina-danger-bg p-4 text-sm font-semibold text-combina-danger-text"
        >
          {mensagemErro}
        </div>
      )}
      {mensagemSucesso && (
        <div
          role="status"
          className="rounded-2xl bg-combina-success-bg p-4 text-sm font-semibold text-combina-success-text"
        >
          {mensagemSucesso}
        </div>
      )}

      {/* Cabeçalho do Convite com Contagem Regressiva */}
      <div className="flex flex-col gap-3 rounded-3xl border border-combina-border-base bg-combina-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {convite.empresa && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-combina-primary-light px-3 py-1 text-xs font-bold text-combina-primary-dark">
              <Icone nome="empresa" tamanho={14} />
              Happy Hour {convite.nomeEmpresa ? `• ${convite.nomeEmpresa}` : 'da Firma'}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${
              expirou
                ? 'bg-combina-danger-bg text-combina-danger-text'
                : 'bg-combina-warning-bg text-combina-warning-text'
            }`}
          >
            <Icone nome="relogio" tamanho={14} />
            {formatarTempo(segundosRestantes)}
          </span>
        </div>

        <h1 className="font-display text-2xl font-bold tracking-tight text-combina-dark sm:text-3xl">
          {convite.titulo}
        </h1>

        {convite.empresa && convite.limitePorPessoa && (
          <p className="text-xs text-combina-text-muted">
            Teto pago pela empresa: <strong className="text-combina-dark">{formatarBRL(convite.limitePorPessoa)}</strong> por participante confirmado.
          </p>
        )}
      </div>

      {/* Formulário de Entrada (se não autenticado) */}
      {!estaAutenticado ? (
        <div className="flex flex-col gap-4 rounded-3xl border border-combina-border-base bg-combina-surface p-6 shadow-card">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-2xl bg-combina-primary/10 text-combina-primary">
              <Icone nome="usuario" tamanho={20} />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-combina-dark">Quem é você na galera?</h2>
              <p className="text-xs text-combina-text-muted">Sem cadastro ou senha. Só informe seu apelido.</p>
            </div>
          </div>

          <form onSubmit={handleEntrar} className="flex flex-col gap-3">
            <div>
              <label htmlFor="apelido" className="block text-xs font-bold text-combina-text-subtle">
                Seu apelido ou nome
              </label>
              <input
                id="apelido"
                type="text"
                required
                maxLength={40}
                placeholder="Ex: Pedro, Mari do Financeiro"
                value={apelidoInput}
                onChange={(e) => setApelidoInput(e.target.value)}
                className="mt-1 w-full rounded-2xl border border-combina-border-base bg-combina-background px-4 py-3 text-sm font-semibold text-combina-dark focus:border-combina-primary focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-combina-primary px-6 text-sm font-bold text-combina-on-primary transition hover:bg-combina-primary-dark disabled:opacity-50"
            >
              {isPending ? 'Entrando...' : 'Entrar e votar'}
            </button>
          </form>
        </div>
      ) : (
        /* Participante autenticado: boas-vindas e ações */
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between rounded-2xl bg-combina-background p-3 text-xs text-combina-text-muted">
            <span>
              Entrou como <strong className="text-combina-dark">{meuParticipante?.apelido}</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                startTransition(async () => {
                  await sairConvitePublico(codigo);
                  router.refresh();
                });
              }}
              className="font-bold text-combina-primary hover:underline"
            >
              Trocar apelido
            </button>
          </div>

          {/* Votação das Opções de Fornecedor */}
          {convite.opcoes.length > 0 && (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold text-combina-dark">
                  Onde pedir hoje?
                </h2>
                <span className="text-xs text-combina-text-muted">
                  {totalVotos} {totalVotos === 1 ? 'voto' : 'votos'}
                </span>
              </div>

              <div className="grid gap-3">
                {convite.opcoes.map((op) => {
                  const percentual = totalVotos > 0 ? Math.round((op.votos / totalVotos) * 100) : 0;
                  const voteiNeste = meuParticipante?.opcaoVotadaId === op.id;

                  return (
                    <div
                      key={op.id}
                      className={`relative flex flex-col gap-3 overflow-hidden rounded-3xl border p-4 transition ${
                        voteiNeste
                          ? 'border-combina-primary bg-combina-primary-light/10'
                          : 'border-combina-border-base bg-combina-surface'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-col gap-0.5">
                          <h3 className="font-display font-bold text-combina-dark">{op.nomeComercial}</h3>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-combina-text-muted">
                            {op.notaMedia !== null && op.notaMedia !== undefined && (
                              <SeloNota nota={Number(op.notaMedia)} variante="compacto" />
                            )}
                            {op.distanciaKm !== null && op.distanciaKm !== undefined && (
                              <span>• {Number(op.distanciaKm).toFixed(1)} km</span>
                            )}
                            {op.tempoPreparoMin && (
                              <span>• ~{op.tempoPreparoMin} min</span>
                            )}
                          </div>
                          {op.precoAPartirDe && (
                            <span className="mt-1 text-xs font-bold text-combina-dark">
                              a partir de {formatarBRL(op.precoAPartirDe)}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={expirou || isPending}
                          onClick={() => handleVotar(op.id)}
                          className={`inline-flex shrink-0 items-center justify-center rounded-full px-4 py-2 text-xs font-extrabold transition ${
                            voteiNeste
                              ? 'bg-combina-primary text-combina-on-primary'
                              : 'border border-combina-border-base bg-combina-background text-combina-dark hover:bg-combina-surface'
                          } disabled:opacity-50`}
                        >
                          {voteiNeste ? 'Meu voto ✓' : 'Votar'}
                        </button>
                      </div>

                      {/* Barra de Progresso do Voto */}
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-combina-background">
                          <div
                            className="h-full rounded-full bg-combina-primary transition-all duration-300"
                            style={{ width: `${percentual}%` }}
                          />
                        </div>
                        <span className="w-12 text-right text-xs font-bold text-combina-text-muted">
                          {percentual}% ({op.votos})
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Confirmação de Presença e Preferência */}
          <div className="flex flex-col gap-4 rounded-3xl border border-combina-border-base bg-combina-surface p-5">
            <h2 className="font-display text-lg font-bold text-combina-dark">Você vai?</h2>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => handlePresenca('VOU')}
                className={`flex flex-col items-center justify-center gap-1 rounded-2xl py-3 text-xs font-extrabold transition ${
                  meuParticipante?.presenca === 'VOU'
                    ? 'border-2 border-combina-success-border bg-combina-success-bg text-combina-success-text'
                    : 'border border-combina-border-base bg-combina-background text-combina-text-subtle hover:bg-combina-surface'
                }`}
              >
                <Icone nome="check" tamanho={16} />
                Vou!
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={() => handlePresenca('TALVEZ')}
                className={`flex flex-col items-center justify-center gap-1 rounded-2xl py-3 text-xs font-extrabold transition ${
                  meuParticipante?.presenca === 'TALVEZ'
                    ? 'border-2 border-combina-warning-border bg-combina-warning-bg text-combina-warning-text'
                    : 'border border-combina-border-base bg-combina-background text-combina-text-subtle hover:bg-combina-surface'
                }`}
              >
                <Icone nome="relogio" tamanho={16} />
                Talvez
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={() => handlePresenca('NAO_VOU')}
                className={`flex flex-col items-center justify-center gap-1 rounded-2xl py-3 text-xs font-extrabold transition ${
                  meuParticipante?.presenca === 'NAO_VOU'
                    ? 'border-2 border-combina-danger-border bg-combina-danger-bg text-combina-danger-text'
                    : 'border border-combina-border-base bg-combina-background text-combina-text-subtle hover:bg-combina-surface'
                }`}
              >
                <Icone nome="fechar" tamanho={16} />
                Não vou
              </button>
            </div>

            <form onSubmit={handleSalvarPreferencia} className="flex flex-col gap-2">
              <label htmlFor="pref" className="text-xs font-bold text-combina-text-subtle">
                Preferência ou restrição (opcional)
              </label>
              <div className="flex gap-2">
                <input
                  id="pref"
                  type="text"
                  maxLength={80}
                  placeholder="Ex: cerveja IPA, sem glúten, suco"
                  value={preferenciaInput}
                  onChange={(e) => setPreferenciaInput(e.target.value)}
                  className="flex-1 rounded-2xl border border-combina-border-base bg-combina-background px-3 py-2 text-xs font-semibold text-combina-dark focus:border-combina-primary focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-full bg-combina-dark px-4 py-2 text-xs font-bold text-white transition hover:bg-combina-dark-surface disabled:opacity-50"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>

          {/* Quem já confirmou */}
          <div className="flex flex-col gap-3 rounded-3xl border border-combina-border-base bg-combina-surface p-5">
            <h2 className="font-display text-lg font-bold text-combina-dark">
              A galera ({confirmados.length} confirmados)
            </h2>

            {confirmados.length === 0 ? (
              <p className="text-xs text-combina-text-muted">Nenhum confirmado ainda. Seja o primeiro!</p>
            ) : (
              <ul className="flex flex-col divide-y divide-combina-border-light text-xs">
                {confirmados.map((p) => (
                  <li key={p.id} className="flex items-center justify-between py-2">
                    <span className="font-bold text-combina-dark">{p.apelido}</span>
                    {p.preferencia ? (
                      <span className="rounded-md bg-combina-background px-2 py-0.5 text-combina-text-muted">
                        {p.preferencia}
                      </span>
                    ) : (
                      <span className="text-combina-success-text">Confirmado</span>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {talvez.length > 0 && (
              <div className="border-t border-combina-border-light pt-2 text-xs text-combina-warning-text">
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
        </div>
      )}
    </div>
  );
}
