import Link from 'next/link';
import { Icone } from '@/components/ui/icones';
import { formatarBRL } from '@/lib/formatar';
import type { Pacote } from '@/types/dominio';

const faixa = (p: Pacote) =>
  p.convidadosMin && p.convidadosMax ? `${p.convidadosMin} a ${p.convidadosMax} convidados` : p.convidadosMax ? `até ${p.convidadosMax} convidados` : p.convidadosMin ? `a partir de ${p.convidadosMin} convidados` : null;

/**
 * Pacotes na loja, em cartões: preço "a partir de" como número principal, faixa de convidados, o que inclui e o pedido
 * já com o pacote escolhido. Sem selos inventados ("mais vendido" etc.): a ordem é a que o fornecedor escolheu.
 * No celular, os cartões deslizam lado a lado (scroll-snap); no computador, grade.
 */
export function VitrinePacotes({ pacotes, hrefPedido, rotuloPedido = 'Pedir orçamento deste pacote' }: { pacotes: Pacote[]; hrefPedido: (p: Pacote) => string; rotuloPedido?: string }) {
  if (pacotes.length === 0) return null;
  return (
    <ul className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 lg:grid-cols-3">
      {pacotes.map((p) => {
        const f = faixa(p);
        return (
          <li key={p.id} className="relative flex w-[82%] shrink-0 snap-start flex-col gap-3 rounded-3xl border border-combina-border-base bg-combina-surface p-5 md:w-auto">
            <div className="flex flex-col gap-1">
              <h3 className="text-lg font-extrabold leading-6 tracking-[-0.2px]">{p.nome}</h3>
              {f ? <p className="text-[13px] font-semibold text-combina-text-muted">{f}</p> : null}
            </div>
            <p className="flex flex-col">
              <span className="text-[13px] text-combina-text-muted">a partir de</span>
              <span className="whitespace-nowrap text-[28px] font-extrabold leading-8 tabular-nums tracking-[-0.6px]">{formatarBRL(p.precoAPartirDe)}</span>
            </p>
            <p className="text-sm leading-5 text-combina-text-subtle">{p.descricao}</p>
            {p.itensInclusos.length > 0 ? (
              <ul className="flex flex-col gap-1.5 border-t border-combina-border-light pt-3 text-sm">
                {p.itensInclusos.map((i) => (
                  <li key={i} className="flex gap-2">
                    <Icone nome="check" tamanho={16} className="mt-0.5 shrink-0 text-combina-success-text" aria-hidden="true" />
                    <span>{i}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            <Link href={hrefPedido(p)} className="mt-auto inline-flex min-h-12 items-center justify-center rounded-full bg-combina-dark px-5 text-center text-sm font-bold text-white transition-colors hover:bg-combina-dark-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary">
              {rotuloPedido}
              <span className="sr-only">: {p.nome}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
