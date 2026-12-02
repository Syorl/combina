'use client';

import { useEffect, useState, useTransition } from 'react';
import { io, type Socket } from 'socket.io-client';
import { Icone, type NomeIcone } from '@/components/ui/icones';
import { ROTULOS_ETAPA_DIA_D, estaNoPeriodoDiaD } from '@/lib/formatar';
import type { EtapaDiaD } from '@/types/dominio';
import { obterTicketChat } from '@/features/chat/actions';
import { atualizarStatusDiaD } from './actions';

interface CheckinDiaDProps {
  contratacaoId: string;
  etapaInicial?: EtapaDiaD | null;
  eventoData?: string | null;
  visao: 'organizador' | 'fornecedor';
}

const ETAPAS: Array<{ etapa: EtapaDiaD; rotuloFornecedor: string; rotuloGeral: string; icone: NomeIcone }> = [
  { etapa: 'A_CAMINHO', rotuloFornecedor: 'Estou a caminho', rotuloGeral: 'A caminho', icone: 'pino' },
  { etapa: 'CHEGOU', rotuloFornecedor: 'Cheguei ao local', rotuloGeral: 'Chegou', icone: 'check' },
  { etapa: 'MONTANDO', rotuloFornecedor: 'Montagem iniciada', rotuloGeral: 'Montando', icone: 'engrenagem' },
  { etapa: 'PRONTO', rotuloFornecedor: 'Pronto para o evento', rotuloGeral: 'Pronto', icone: 'estrela' },
  { etapa: 'FINALIZADO', rotuloFornecedor: 'Serviço finalizado', rotuloGeral: 'Finalizado', icone: 'fechar' },
];

const CORES_ETAPA: Record<EtapaDiaD, { bg: string; texto: string; border: string }> = {
  A_CAMINHO: { bg: 'bg-combina-info-bg', texto: 'text-combina-info-text', border: 'border-blue-300' },
  CHEGOU: { bg: 'bg-combina-warning-bg', texto: 'text-combina-warning-text', border: 'border-combina-warning-text/40' },
  MONTANDO: { bg: 'bg-combina-info-bg', texto: 'text-combina-info-text', border: 'border-purple-300' },
  PRONTO: { bg: 'bg-combina-success-bg', texto: 'text-combina-success-text', border: 'border-combina-success-text/30' },
  FINALIZADO: { bg: 'bg-combina-background', texto: 'text-combina-text-subtle', border: 'border-combina-border-base' },
};

export function CheckinDiaD({
  contratacaoId,
  etapaInicial,
  eventoData,
  visao,
}: CheckinDiaDProps) {
  const [etapaAtual, setEtapaAtual] = useState<EtapaDiaD | null>(etapaInicial ?? null);
  const [isPending, startTransition] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  // Escuta atualizações de status em tempo real via socket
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

        socket.on('diad:status', (payload: { contratacaoId: string; etapa: EtapaDiaD }) => {
          if (payload.contratacaoId === contratacaoId) {
            setEtapaAtual(payload.etapa);
          }
        });
      } catch {
        // Fallback silencioso de socket
      }
    }

    void conectar();

    return () => {
      encerrado = true;
      if (socket) socket.disconnect();
    };
  }, [contratacaoId]);

  const noDiaD = estaNoPeriodoDiaD(eventoData);
  if (!noDiaD) return null;

  const handleMudarEtapa = (novaEtapa: EtapaDiaD) => {
    if (isPending || etapaAtual === 'FINALIZADO') return;
    setErro(null);

    startTransition(async () => {
      const res = await atualizarStatusDiaD(visao, contratacaoId, novaEtapa);
      if (!res.ok) {
        setErro(res.erro || 'Falha ao atualizar status.');
      } else {
        setEtapaAtual(novaEtapa);
      }
    });
  };

  const cor = etapaAtual ? CORES_ETAPA[etapaAtual] : null;

  return (
    <section
      aria-label="Controle Dia D"
      className="bg-combina-warning-bg flex flex-col gap-4 rounded-2xl border-2 border-combina-warning-text/40 p-5 backdrop-blur-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 items-center justify-center rounded-xl bg-combina-serpentina text-[#22163A]">
            <Icone nome="relogio" tamanho={20} />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight text-combina-text">Modo Dia D · Check-in</h2>
            <p className="text-xs text-combina-text-muted">
              {visao === 'fornecedor'
                ? 'Atualize o seu status para manter o organizador informado em tempo real.'
                : 'Acompanhe e registre a situação do fornecedor no dia do evento.'}
            </p>
          </div>
        </div>

        {etapaAtual ? (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${cor?.bg} ${cor?.texto} ${cor?.border}`}
          >
            <span className="size-2 rounded-full bg-current" />
            {ROTULOS_ETAPA_DIA_D[etapaAtual]}
          </span>
        ) : (
          <span className="inline-flex items-center rounded-full border border-dashed border-combina-border-focus px-3 py-1 text-xs font-bold text-combina-text-muted">
            Aguardando check-in
          </span>
        )}
      </div>

      {erro ? (
        <p className="rounded-xl bg-combina-danger-bg p-3 text-xs font-bold text-combina-danger-text">
          {erro}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2 pt-1">
        {ETAPAS.map((item) => {
          const ehAtual = etapaAtual === item.etapa;
          const finalizado = etapaAtual === 'FINALIZADO';
          const desabilitado = isPending || finalizado;

          return (
            <button
              key={item.etapa}
              type="button"
              disabled={desabilitado}
              onClick={() => handleMudarEtapa(item.etapa)}
              className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-black transition-all ${
                ehAtual
                  ? 'bg-combina-serpentina text-[#22163A] ring-2 ring-combina-serpentina'
                  : 'border border-combina-border-base bg-white text-combina-text hover:border-combina-warning-text/40 hover:bg-combina-warning-bg disabled:opacity-50 dark:border-combina-border-light dark:bg-combina-surface'
              }`}
            >
              <Icone nome={item.icone} tamanho={16} />
              {visao === 'fornecedor' ? item.rotuloFornecedor : item.rotuloGeral}
            </button>
          );
        })}
      </div>

      {etapaAtual === 'FINALIZADO' ? (
        <p className="text-xs text-combina-text-muted">
          Serviço finalizado com sucesso no Dia D. Não é possível reverter o status.
        </p>
      ) : null}
    </section>
  );
}
