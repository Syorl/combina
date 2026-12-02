'use client';

import { AnimatePresence, m } from 'motion/react';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import { CaixaMarcar } from '@/components/ui/controles';
import { MOLA } from '@/components/ui/movimento';
import { Selecao } from '@/components/ui/selecao';
import { toast } from '@/components/ui/toasts';
import { pedirOrcamentoCombo } from './actions';

/**
 * Pedido de orçamento do combo: uma mensagem, um evento, e o app manda uma solicitação para cada loja.
 * Depois mostra as solicitações criadas, cada uma com a sua conversa.
 */
export function FormPedirCombo({ comboId, eventos, moodboards, lojas }: { comboId: string; eventos: Array<[string, string]>; moodboards: Record<string, number>; lojas: string[] }) {
  const [eventoId, setEventoId] = useState(eventos[0]?.[0] ?? '');
  const [mensagem, setMensagem] = useState('');
  const [anexar, setAnexar] = useState(true);
  const [criadas, setCriadas] = useState<Array<{ id: string; nomeComercial: string }> | null>(null);
  const [pendente, iniciar] = useTransition();
  const fotos = moodboards[eventoId] ?? 0;

  const enviar = () =>
    iniciar(async () => {
      const r = await pedirOrcamentoCombo(comboId, { eventoId, mensagem, anexarMoodboard: anexar && fotos > 0 });
      if (!r.ok) return void toast(r.erro, { tipo: 'erro' });
      setCriadas(r.dados.solicitacoes);
    });

  return (
    <AnimatePresence mode="wait" initial={false}>
      {criadas ? (
        <m.div key="feito" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={MOLA} role="status" className="flex flex-col gap-3">
          <p className="text-lg font-bold">Pedido enviado para {criadas.length} lojas</p>
          <p className="text-sm text-combina-text-muted">Cada uma responde com a própria proposta, já com o desconto do combo. Você compara tudo no evento.</p>
          <ul className="flex flex-col gap-2">
            {criadas.map((s) => (
              <li key={s.id}>
                <Link href={`/organizador/solicitacoes/${s.id}`} className="flex min-h-12 items-center justify-between gap-3 rounded-2xl bg-combina-surface px-4 font-bold shadow-card hover:text-combina-primary-dark">
                  {s.nomeComercial}
                  <span className="text-sm font-semibold text-combina-text-muted">Ver pedido</span>
                </Link>
              </li>
            ))}
          </ul>
        </m.div>
      ) : (
        <m.div key="form" exit={{ opacity: 0 }} className="flex flex-col gap-4">
          <Selecao id="combo-evento" rotulo="Evento" opcoes={eventos} value={eventoId} aoMudar={setEventoId} />
          <label className="flex flex-col gap-1.5 text-sm font-bold">
            Mensagem para as lojas
            <textarea value={mensagem} onChange={(e) => setMensagem(e.target.value)} maxLength={3000} rows={4} placeholder="Ex.: 120 convidados, festa no salão do prédio, das 19h à meia-noite." className="rounded-2xl border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base font-normal" />
          </label>
          {fotos > 0 ? <CaixaMarcar checked={anexar} onChange={(e) => setAnexar(e.target.checked)} rotulo="Anexar moodboard" descricao={`As ${fotos} ${fotos === 1 ? 'foto' : 'fotos'} de referência vão junto, só para leitura.`} /> : null}
          <button type="button" onClick={enviar} disabled={pendente || !eventoId || mensagem.trim().length < 5} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-combina-primary px-6 font-bold text-combina-on-primary hover:bg-combina-primary-hover disabled:opacity-50">
            Pedir orçamento às {lojas.length} lojas
          </button>
          <p className="text-xs text-combina-text-muted">Sai um pedido para {lojas.join(' e ')}. Sem pagamento agora.</p>
        </m.div>
      )}
    </AnimatePresence>
  );
}
