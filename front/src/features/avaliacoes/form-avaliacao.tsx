'use client';

import { useState } from 'react';
import { EscolhaOculta } from '@/components/ui/controles';
import { AreaTexto, FormAcao } from '@/components/ui/form-acao';
import { CRITERIOS, type Criterio } from '@/types/dominio';
import type { EstadoForm } from '@/types/auth';
import { DESCRICAO_NOTA, ROTULO_CRITERIO } from './rotulos';

const foco = 'has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-combina-primary';

/** Um critério: grupo de 5 botões de opção (setas do teclado trocam a nota); a estrela só é o desenho. */
function Estrelas({ criterio, valor, aoMudar }: { criterio: Criterio; valor: number; aoMudar: (n: number) => void }) {
  return (
    <fieldset className="flex flex-col gap-1">
      <legend className="text-sm font-semibold text-combina-dark">{ROTULO_CRITERIO[criterio]}</legend>
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className={`flex size-11 cursor-pointer items-center justify-center rounded-lg text-2xl transition-transform ${foco} ${n <= valor ? 'text-combina-primary' : 'text-combina-border-focus'}`}>
            <EscolhaOculta tipo="radio" name={criterio} value={n} required checked={valor === n} onChange={() => aoMudar(n)} className="sr-only" />
            <span aria-hidden="true">★</span>
            <span className="sr-only">{n} de 5, {DESCRICAO_NOTA[n]}</span>
          </label>
        ))}
        <span aria-live="polite" className="ml-2 text-sm text-combina-text-muted">{valor ? DESCRICAO_NOTA[valor] : 'Escolha uma nota'}</span>
      </div>
    </fieldset>
  );
}

export interface ItemParaAvaliar {
  id: string;
  nome: string;
  tipo: 'SERVICO' | 'PACOTE';
}

export function FormAvaliacao({
  acao,
  aviso,
  itensParaAvaliar,
}: {
  acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;
  aviso: string;
  itensParaAvaliar?: ItemParaAvaliar[];
}) {
  const [notas, setNotas] = useState<Record<Criterio, number>>({ qualidade: 0, pontualidade: 0, comunicacao: 0, cumpriuProposta: 0, custoBeneficio: 0 });
  const [notasItens, setNotasItens] = useState<Record<string, number>>({});
  return (
    <FormAcao acao={acao} enviar="Enviar avaliação">
      {(estado) => (
        <>
          <p className="rounded-xl bg-combina-info-bg p-3 text-sm text-combina-info-text">{aviso}</p>
          {CRITERIOS.map((c) => (
            <Estrelas key={c} criterio={c} valor={notas[c] || Number(estado.campos?.[c] ?? 0)} aoMudar={(n) => setNotas((v) => ({ ...v, [c]: n }))} />
          ))}
          <AreaTexto id="comentario" rotulo="Comentário geral (opcional)" maxLength={1000} defaultValue={estado.campos?.comentario} />

          {itensParaAvaliar && itensParaAvaliar.length > 0 && (
            <div className="flex flex-col gap-4 border-t border-combina-border-light pt-4">
              <div>
                <h4 className="font-bold text-combina-dark">E os itens recebidos?</h4>
                <p className="text-xs text-combina-text-muted">
                  Dê estrelas específicas para o serviço ou pacote contratado (opcional, dá para pular).
                </p>
              </div>

              {itensParaAvaliar.map((it) => {
                const notaAtual = notasItens[it.id] || 0;
                return (
                  <div key={it.id} className="flex flex-col gap-2 rounded-2xl border border-combina-border-light bg-combina-background p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-combina-dark">{it.nome}</span>
                      <span className="text-xs font-semibold text-combina-text-muted">
                        {it.tipo === 'SERVICO' ? 'Serviço' : 'Pacote'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setNotasItens((prev) => ({ ...prev, [it.id]: prev[it.id] === n ? 0 : n }))}
                          className={`flex size-9 items-center justify-center rounded-lg text-xl transition ${
                            n <= notaAtual ? 'text-combina-primary' : 'text-combina-border-focus'
                          }`}
                        >
                          ★
                        </button>
                      ))}
                      <input type="hidden" name={`item_nota_${it.id}`} value={notaAtual || ''} />
                      <input type="hidden" name={`item_tipo_${it.id}`} value={it.tipo} />
                      {notaAtual > 0 && (
                        <button
                          type="button"
                          onClick={() => setNotasItens((prev) => ({ ...prev, [it.id]: 0 }))}
                          className="ml-2 text-xs text-combina-text-muted hover:underline"
                        >
                          Limpar
                        </button>
                      )}
                    </div>

                    <input
                      type="text"
                      name={`item_comentario_${it.id}`}
                      maxLength={280}
                      placeholder="Comentário sobre este item (até 280 caracteres, opcional)"
                      className="rounded-xl border border-combina-border-base bg-combina-surface px-3 py-2 text-xs text-combina-dark focus:border-combina-primary focus:outline-none"
                    />
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </FormAcao>
  );
}
