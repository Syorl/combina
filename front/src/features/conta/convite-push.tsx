'use client';

import { useEffect, useState } from 'react';
import { Icone } from '@/components/ui/icones';
import { toast } from '@/components/ui/toasts';
import { CHAVE_CONVITE_PUSH, consultarEstadoPush, ligarPushNoAparelho } from './push-cliente';

export function ConvitePush({ mensagem = 'Quer saber na hora quando o fornecedor responder? Ative os avisos neste aparelho.' }: { mensagem?: string }) {
  const [visivel, setVisivel] = useState(false);
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    let cancelado = false;
    try {
      if (localStorage.getItem(CHAVE_CONVITE_PUSH) === '1') return;
    } catch {
      return;
    }
    void consultarEstadoPush().then((estado) => {
      if (!cancelado && !estado.inscrito) {
        setVisivel(true);
      }
    });
    return () => {
      cancelado = true;
    };
  }, []);

  if (!visivel) return null;

  async function ativar() {
    setCarregando(true);
    try {
      const r = await ligarPushNoAparelho();
      if (r.ok) {
        toast('Notificações push ativadas neste aparelho.');
        setVisivel(false);
      } else {
        toast(r.erro ?? 'Não foi possível ativar as notificações push.', { tipo: 'erro' });
      }
    } finally {
      setCarregando(false);
    }
  }

  function dispensar() {
    try {
      localStorage.setItem(CHAVE_CONVITE_PUSH, '1');
    } catch {
      /* sem localStorage */
    }
    setVisivel(false);
  }

  return (
    <aside
      aria-label="Convite para notificações push"
      className="flex flex-col justify-between gap-3 rounded-2xl border border-combina-border-base bg-combina-surface p-4 shadow-card sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-combina-primary-light text-combina-primary">
          <Icone nome="sino" tamanho={18} />
        </span>
        <div className="flex flex-col gap-0.5">
          <p className="text-sm font-bold text-combina-dark">Avisos instantâneos neste aparelho</p>
          <p className="text-xs text-combina-text-muted">{mensagem}</p>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void ativar()}
          disabled={carregando}
          className="min-h-11 rounded-full bg-combina-primary px-4 py-2 text-xs font-bold text-combina-on-primary hover:bg-combina-primary-hover disabled:opacity-60"
        >
          {carregando ? 'Ativando...' : 'Ativar notificações push'}
        </button>
        <button
          type="button"
          onClick={dispensar}
          disabled={carregando}
          className="min-h-11 rounded-full border border-combina-border-base bg-combina-surface px-3.5 py-2 text-xs font-semibold text-combina-text-muted hover:text-combina-dark"
        >
          Agora não
        </button>
      </div>
    </aside>
  );
}
