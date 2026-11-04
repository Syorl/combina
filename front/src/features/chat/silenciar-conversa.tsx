'use client';

import { useState, useTransition } from 'react';
import { Icone } from '@/components/ui/icones';
import { toast } from '@/components/ui/toasts';
import { silenciarConversa } from '@/features/conta/acoes';

/** Silencia (ou reativa) só os avisos de mensagem desta conversa. As mensagens continuam chegando no chat. */
export function SilenciarConversa({ solicitacaoId }: { solicitacaoId: string }) {
  const [silenciada, setSilenciada] = useState(false);
  const [pendente, iniciar] = useTransition();

  function alternar() {
    const novo = !silenciada;
    iniciar(async () => {
      const r = await silenciarConversa(solicitacaoId, novo);
      if (r.ok) {
        setSilenciada(novo);
        toast(novo ? 'Conversa silenciada: você não recebe aviso de novas mensagens.' : 'Avisos desta conversa reativados.', { acao: { rotulo: 'Desfazer', aoClicar: () => void silenciarConversa(solicitacaoId, !novo).then((x) => x.ok && setSilenciada(!novo)) } });
      } else toast(r.erro ?? 'Não foi possível alterar.', { tipo: 'erro' });
    });
  }

  return (
    <button type="button" onClick={alternar} disabled={pendente} aria-pressed={silenciada} className="inline-flex min-h-11 items-center gap-2 rounded-full border-[1.5px] border-combina-border-focus bg-white px-4 text-sm font-bold hover:bg-combina-background disabled:opacity-60">
      <Icone nome="sino" tamanho={16} /> {silenciada ? 'Reativar avisos da conversa' : 'Silenciar avisos da conversa'}
    </button>
  );
}
