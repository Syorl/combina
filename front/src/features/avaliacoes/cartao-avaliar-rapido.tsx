'use client';

import { useState, useTransition } from 'react';
import { toast } from '@/components/ui/toasts';
import { DESCRICAO_NOTA } from './rotulos';

export interface CartaoAvaliarRapidoProps {
  /** Nome da pessoa ou loja avaliada (aparece em "Avalie X"). */
  nomeAlvo: string;
  /** Subtítulo opcional (ex.: nome do evento ou "Pedido do Combina Agora"). */
  subtitulo?: string;
  /** Lista [codigo, rotulo] das etiquetas de 1 toque permitidas para este papel/fluxo. */
  etiquetasDisponiveis: ReadonlyArray<readonly [string, string]>;
  /** Aviso de duplo-cego (ex.: 14 dias ou 72 h). */
  aviso?: string;
  /** Callback assíncrono que envia a avaliação ao servidor. */
  aoEnviar: (
    nota: number,
    etiquetas: string[],
    comentario: string,
  ) => Promise<{ ok: boolean; erro?: string; mensagem?: string }>;
  /** Chamado depois que o envio dá certo. */
  aoConcluir?: () => void;
}

/**
 * Cartão de avaliação rápida pós-serviço ("Avalie X"): estrelas grandes clicáveis + etiquetas de 1 toque
 * (até 3) + comentário opcional. Usado pelos dois lados em contratações concluídas e pedidos do Agora.
 */
export function CartaoAvaliarRapido({
  nomeAlvo,
  subtitulo,
  etiquetasDisponiveis,
  aviso,
  aoEnviar,
  aoConcluir,
}: CartaoAvaliarRapidoProps) {
  const [nota, setNota] = useState(0);
  const [etiquetas, setEtiquetas] = useState<string[]>([]);
  const [comentario, setComentario] = useState('');
  const [enviado, setEnviado] = useState(false);
  const [pendente, iniciar] = useTransition();

  function alternarEtiqueta(codigo: string) {
    setEtiquetas((atuais) => {
      if (atuais.includes(codigo)) return atuais.filter((e) => e !== codigo);
      if (atuais.length >= 3) return atuais;
      return [...atuais, codigo];
    });
  }

  function enviar() {
    if (nota < 1 || nota > 5) return;
    iniciar(async () => {
      const r = await aoEnviar(nota, etiquetas, comentario.trim());
      if (!r.ok) {
        toast(r.erro ?? 'Não foi possível enviar a avaliação.', { tipo: 'erro' });
        return;
      }
      setEnviado(true);
      toast(r.mensagem ?? 'Avaliação enviada. Obrigado!', { tipo: 'sucesso' });
      aoConcluir?.();
    });
  }

  if (enviado) {
    return (
      <div
        role="status"
        className="rounded-2xl bg-combina-success-bg p-4 text-sm font-bold text-combina-success-text"
      >
        Avaliação enviada para {nomeAlvo}! {aviso ?? 'Ela aparece assim que a outra parte também avaliar.'}
      </div>
    );
  }

  return (
    <section
      aria-label={`Avalie ${nomeAlvo}`}
      data-testid="cartao-avaliar-rapido"
      className="flex flex-col items-center gap-4 rounded-[18px] border border-combina-primary/25 bg-combina-primary-light/60 p-5 text-center"
    >
      <div className="flex flex-col gap-0.5">
        <h3 className="font-display text-lg font-bold text-combina-dark">Avalie {nomeAlvo}</h3>
        {subtitulo ? <p className="text-sm text-combina-text-subtle">{subtitulo}</p> : null}
      </div>

      <div role="radiogroup" aria-label={`Nota para ${nomeAlvo}`} className="flex items-center justify-center gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={nota === n}
            aria-label={`${n} ${n === 1 ? 'estrela' : 'estrelas'}, ${DESCRICAO_NOTA[n]}`}
            onClick={() => setNota(n)}
            className="flex size-12 items-center justify-center rounded-[12px] transition-transform hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary"
          >
            <svg
              width="34"
              height="34"
              viewBox="0 0 24 24"
              fill={n <= nota ? '#FFC23D' : 'none'}
              stroke={n <= nota ? '#D4950A' : 'currentColor'}
              strokeWidth="1.6"
              strokeLinejoin="round"
              aria-hidden="true"
              className={n <= nota ? '' : 'text-combina-border-focus'}
            >
              <path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.3L5.8 21 7 14.2 2 9.3l6.9-1z" />
            </svg>
          </button>
        ))}
      </div>

      <p aria-live="polite" className="text-sm font-bold text-combina-primary-dark">
        {nota > 0 ? DESCRICAO_NOTA[nota] : 'Toque nas estrelas para começar'}
      </p>

      {nota > 0 ? (
        <div className="flex w-full max-w-md flex-col items-center gap-3">
          <div role="group" aria-label="Etiquetas de 1 toque (até 3)" className="flex flex-wrap justify-center gap-2">
            {etiquetasDisponiveis.map(([codigo, rotulo]) => {
              const marcada = etiquetas.includes(codigo);
              return (
                <button
                  key={codigo}
                  type="button"
                  aria-pressed={marcada}
                  disabled={!marcada && etiquetas.length >= 3}
                  onClick={() => alternarEtiqueta(codigo)}
                  className={`min-h-10 rounded-full border-[1.5px] px-3.5 text-sm font-bold transition-colors disabled:opacity-40 ${
                    marcada
                      ? 'border-combina-primary bg-combina-primary text-combina-on-primary'
                      : 'border-combina-border-focus bg-combina-surface text-combina-dark hover:border-combina-primary'
                  }`}
                >
                  {marcada ? '✓ ' : ''}
                  {rotulo}
                </button>
              );
            })}
          </div>

          <input
            type="text"
            value={comentario}
            onChange={(e) => setComentario(e.target.value)}
            maxLength={280}
            aria-label={`Comentário sobre ${nomeAlvo} (opcional)`}
            placeholder="Quer deixar um comentário? (opcional)"
            className="w-full rounded-[12px] border-[1.5px] border-combina-border-focus bg-combina-surface px-3.5 py-3 text-base text-combina-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary"
          />

          {aviso ? <p className="text-xs text-combina-text-muted">{aviso}</p> : null}

          <button
            type="button"
            disabled={pendente}
            onClick={enviar}
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-combina-primary px-6 font-bold text-combina-on-primary transition-colors hover:bg-combina-primary-hover disabled:opacity-50"
          >
            {pendente ? 'Enviando...' : 'Enviar avaliação rápida'}
          </button>
        </div>
      ) : null}
    </section>
  );
}
