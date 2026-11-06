'use client';

import { useState } from 'react';
import { Folha } from '@/components/ui/folha';
import { Icone } from '@/components/ui/icones';
import { toast } from '@/components/ui/toasts';
import { adicionarNaSacola, formatarReais, restaurarSacola, type ItemSacola, type Sacola } from './sacola';

export interface ItemCardapio {
  id: string;
  nome: string;
  descricao?: string | null;
  preco: number;
  fotoUrl?: string | null;
  /** Ex.: "Serve 10 pessoas". */
  detalhe?: string | null;
  /** Estoque do dia (padrão 99). */
  max?: number;
}

const botaoQtd = 'sem-pilula flex size-12 items-center justify-center rounded-full text-combina-primary-dark hover:bg-combina-primary-light disabled:opacity-40';

/**
 * Item do cardápio em folha inferior (diálogo no computador): foto, descrição, quantidade com − / +, observação e
 * o botão principal fixo embaixo, "Adicionar • R$ 49,90". Item de outro fornecedor troca a sacola, com "Desfazer".
 */
export function FolhaItem({ item, fornecedor, aoFechar, aoAdicionar }: { item: ItemCardapio | null; fornecedor: NonNullable<Sacola['fornecedor']>; aoFechar: () => void; aoAdicionar?: (i: ItemSacola) => void }) {
  return (
    <Folha aberta={Boolean(item)} aoFechar={aoFechar} titulo={item?.nome ?? 'Item'} voltarFecha>
      {item ? <Conteudo key={item.id} item={item} fornecedor={fornecedor} aoFechar={aoFechar} aoAdicionar={aoAdicionar} /> : null}
    </Folha>
  );
}

function Conteudo({ item, fornecedor, aoFechar, aoAdicionar }: { item: ItemCardapio; fornecedor: NonNullable<Sacola['fornecedor']>; aoFechar: () => void; aoAdicionar?: (i: ItemSacola) => void }) {
  const [quantidade, setQuantidade] = useState(1);
  const [observacao, setObservacao] = useState('');
  const total = item.preco * quantidade;

  function adicionar() {
    const novo: ItemSacola = { id: item.id, nome: item.nome, preco: item.preco, quantidade, observacao: observacao.trim() || undefined, fotoUrl: item.fotoUrl ?? null };
    const { anterior, trocouFornecedor } = adicionarNaSacola(fornecedor, novo);
    aoAdicionar?.(novo);
    aoFechar();
    toast(trocouFornecedor ? `Sacola nova com ${fornecedor.nome}.` : `${item.nome} na sacola.`, { acao: { rotulo: 'Desfazer', aoClicar: () => restaurarSacola(anterior) } });
  }

  return (
    <div className="flex flex-col gap-4">
      {item.fotoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- rota própria, já otimizada pela API
        <img src={item.fotoUrl} alt="" className="-mx-5 aspect-[16/10] w-[calc(100%+2.5rem)] max-w-none object-cover md:mx-0 md:w-full md:rounded-2xl" />
      ) : null}
      {item.descricao ? <p className="text-[15px] leading-6 text-combina-text-subtle">{item.descricao}</p> : null}
      <p className="flex items-baseline gap-2">
        <span className="text-xl font-extrabold tabular-nums">{formatarReais(item.preco)}</span>
        {item.detalhe ? <span className="text-sm text-combina-text-muted">{item.detalhe}</span> : null}
      </p>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`obs-${item.id}`} className="text-sm font-bold">Alguma observação? <span className="font-normal text-combina-text-muted">(opcional)</span></label>
        <textarea
          id={`obs-${item.id}`}
          value={observacao}
          maxLength={200}
          rows={2}
          onChange={(e) => setObservacao(e.target.value)}
          placeholder="Ex.: sem cebola, entregar na portaria"
          className="w-full rounded-2xl border-[1.5px] border-combina-border-focus bg-combina-surface px-4 py-3 text-[15px] focus-visible:outline-2 focus-visible:outline-combina-primary"
        />
      </div>
      {/* Rodapé fixo da folha: quantidade e o botão principal no alcance do polegar. */}
      <div className="sticky bottom-0 -mx-5 -mb-6 flex items-center gap-3 border-t border-combina-border-light bg-combina-surface px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <span className="flex shrink-0 items-center rounded-full border border-combina-border-base" role="group" aria-label="Quantidade">
          <button type="button" aria-label="Menos um" onClick={() => setQuantidade((q) => Math.max(1, q - 1))} disabled={quantidade <= 1} className={botaoQtd}>
            <Icone nome="menos" tamanho={18} />
          </button>
          <span aria-live="polite" className="w-7 text-center font-extrabold tabular-nums">{quantidade}</span>
          <button type="button" aria-label="Mais um" onClick={() => setQuantidade((q) => Math.min(item.max ?? 99, q + 1))} disabled={quantidade >= (item.max ?? 99)} className={botaoQtd}>
            <Icone nome="mais" tamanho={18} />
          </button>
        </span>
        <button type="button" onClick={adicionar} className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full bg-combina-primary px-5 font-extrabold text-white hover:bg-combina-primary-hover">
          Adicionar • {formatarReais(total)}
        </button>
      </div>
    </div>
  );
}
