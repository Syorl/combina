'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Folha } from '@/components/ui/folha';
import { Icone } from '@/components/ui/icones';
import { prefetchAgora } from '@/lib/rotas-agora';
import { useRodape } from '@/components/layout/estado-rodape';
import { alterarQuantidade, formatarReais, lerSacola, limparSacola, restaurarSacola, totalItens, totalValor, useSacola } from './sacola';

// Painel aberto/fechado é um estado só para a barra do celular e o botão do cabeçalho.
let aberto = false;
const ouvintes = new Set<() => void>();
const mudar = (v: boolean) => {
  aberto = v;
  ouvintes.forEach((o) => o());
};
export const abrirSacola = () => mudar(true);
const useAberto = () =>
  useSyncExternalStore(
    (o) => {
      ouvintes.add(o);
      return () => void ouvintes.delete(o);
    },
    () => aberto,
    () => false,
  );

const itensTexto = (n: number) => `${n} ${n === 1 ? 'item' : 'itens'}`;

/**
 * Barra da sacola (celular): flutua acima da barra inferior sempre que houver itens, no mesmo lugar em todas as telas.
 * Desce junto quando a barra inferior some e sai de cena quando a tela tem uma ação principal fixa.
 */
export function BarraSacola() {
  const sacola = useSacola();
  const { barraOculta, acoesFixas } = useRodape();
  const n = totalItens(sacola);
  if (n === 0 || acoesFixas > 0) return null;
  return (
    <div data-barra-oculta={barraOculta ? '' : undefined} className="barra-sacola sobre-barra pointer-events-none fixed inset-x-3 z-[29] md:hidden">
      <button
        type="button"
        onClick={abrirSacola}
        aria-haspopup="dialog"
        className="anim-sacola pointer-events-auto flex min-h-14 w-full items-center gap-3 rounded-full bg-combina-primary px-4 text-left text-white shadow-marca"
      >
        <span aria-hidden="true" className="relative flex size-9 shrink-0 items-center justify-center rounded-full bg-white/15">
          <Icone nome="sacola" tamanho={18} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col leading-tight">
          <span className="font-extrabold">Ver sacola</span>
          <span className="truncate text-xs text-white/85">{sacola.fornecedor?.nome}</span>
        </span>
        <span className="shrink-0 text-right text-sm font-bold tabular-nums">
          {itensTexto(n)} • {formatarReais(totalValor(sacola))}
        </span>
      </button>
    </div>
  );
}

/** Botão da sacola no cabeçalho do computador (abre o painel lateral). */
export function BotaoSacola() {
  const sacola = useSacola();
  const n = totalItens(sacola);
  return (
    <button
      type="button"
      onClick={abrirSacola}
      aria-haspopup="dialog"
      aria-label={n > 0 ? `Sacola, ${itensTexto(n)}, ${formatarReais(totalValor(sacola))}` : 'Sacola vazia'}
      className="relative hidden size-11 items-center justify-center rounded-full text-combina-dark transition-colors hover:bg-combina-background md:flex"
    >
      <Icone nome="sacola" />
      {n > 0 ? (
        <span key={n} aria-hidden="true" className="anim-salto absolute right-0.5 top-0.5 flex min-w-[18px] items-center justify-center rounded-full border-2 border-combina-surface bg-combina-primary px-1 text-[10px] font-extrabold leading-4 text-white tabular-nums">
          {n > 99 ? '99+' : n}
        </span>
      ) : null}
    </button>
  );
}

const botaoQtd = 'sem-pilula flex size-11 items-center justify-center rounded-full text-combina-primary-dark hover:bg-combina-primary-light disabled:opacity-40';

/** Painel da sacola: folha no celular, painel lateral à direita no computador. Remover e limpar têm "Desfazer". */
export function PainelSacola() {
  const sacola = useSacola();
  const estaAberto = useAberto();
  const caminho = usePathname();
  // Trocou de tela (link do painel ou do cabeçalho): fecha.
  useEffect(() => mudar(false), [caminho]);

  const n = totalItens(sacola);
  // Desfazer em vez de confirmar: o aviso fica dentro do painel (o resto da tela está inerte enquanto ele está aberto) por 5 s.
  const [aviso, setAviso] = useState<{ mensagem: string; antes: ReturnType<typeof lerSacola> } | null>(null);
  const relogio = useRef<ReturnType<typeof setTimeout>>(undefined);
  const desfazer = (antes: ReturnType<typeof lerSacola>, mensagem: string) => {
    clearTimeout(relogio.current);
    setAviso({ mensagem, antes });
    relogio.current = setTimeout(() => setAviso(null), 5000);
  };
  useEffect(() => () => clearTimeout(relogio.current), []);
  const avisoDesfazer = aviso ? (
    <div role="status" className="flex min-h-12 items-center gap-3 rounded-full bg-combina-dark py-1 pl-4 pr-1 text-sm font-semibold text-white">
      <span className="flex-1">{aviso.mensagem}</span>
      <button
        type="button"
        onClick={() => {
          restaurarSacola(aviso.antes);
          clearTimeout(relogio.current);
          setAviso(null);
        }}
        className="min-h-11 rounded-full px-4 font-extrabold underline"
      >
        Desfazer
      </button>
    </div>
  ) : null;

  return (
    <Folha aberta={estaAberto} aoFechar={() => mudar(false)} titulo="Sua sacola" lado="direita" voltarFecha>
      {avisoDesfazer}
      {n === 0 || !sacola.fornecedor ? (
        <div className="flex flex-col items-center gap-3 py-8 text-center">
          <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-full bg-combina-primary-light text-combina-primary-dark">
            <Icone nome="sacola" tamanho={24} />
          </span>
          <p className="font-bold">A sacola está vazia</p>
          <p className="max-w-[32ch] text-sm text-combina-text-muted">Escolha itens num fornecedor do Combina Agora e eles aparecem aqui.</p>
          <Link href="/agora" prefetch={prefetchAgora("/agora")} className="inline-flex min-h-12 items-center rounded-full bg-combina-primary px-6 font-bold text-white hover:bg-combina-primary-hover">Ver quem está aberto</Link>
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3">
            <Link href={sacola.fornecedor.href} prefetch={prefetchAgora(sacola.fornecedor.href)} className="flex min-h-11 min-w-0 items-center gap-2 font-extrabold hover:underline">
              <Icone nome="loja" tamanho={18} className="text-combina-primary" />
              <span className="truncate">{sacola.fornecedor.nome}</span>
            </Link>
            <button
              type="button"
              onClick={() => {
                const antes = lerSacola();
                limparSacola();
                desfazer(antes, 'Sacola esvaziada.');
              }}
              className="sem-pilula min-h-11 shrink-0 rounded-full px-3 text-sm font-bold text-combina-primary-dark hover:bg-combina-primary-light"
            >
              Limpar
            </button>
          </div>
          <ul aria-label="Itens da sacola" className="flex flex-col divide-y divide-combina-border-light">
            {sacola.itens.map((item, i) => (
              <li key={`${item.id}-${i}`} className="flex items-center gap-3 py-3">
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-bold">{item.nome}</span>
                  {item.observacao ? <span className="truncate text-xs text-combina-text-muted">Obs.: {item.observacao}</span> : null}
                  <span className="text-sm font-semibold tabular-nums text-combina-text-subtle">{formatarReais(item.preco * item.quantidade)}</span>
                </span>
                <span className="flex shrink-0 items-center rounded-full border border-combina-border-base">
                  <button
                    type="button"
                    aria-label={item.quantidade === 1 ? `Remover ${item.nome}` : `Tirar um ${item.nome}`}
                    onClick={() => {
                      const antes = lerSacola();
                      alterarQuantidade(i, item.quantidade - 1);
                      if (item.quantidade === 1) desfazer(antes, `${item.nome} saiu da sacola.`);
                    }}
                    className={botaoQtd}
                  >
                    <Icone nome={item.quantidade === 1 ? 'lixeira' : 'menos'} tamanho={16} />
                  </button>
                  <span aria-live="polite" className="w-6 text-center text-sm font-extrabold tabular-nums">{item.quantidade}</span>
                  <button type="button" aria-label={`Mais um ${item.nome}`} onClick={() => alterarQuantidade(i, item.quantidade + 1)} disabled={item.quantidade >= 99} className={botaoQtd}>
                    <Icone nome="mais" tamanho={16} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between border-t border-combina-border-light pt-3 text-sm">
            <span className="text-combina-text-muted">Subtotal ({itensTexto(n)})</span>
            <span className="text-lg font-extrabold tabular-nums">{formatarReais(totalValor(sacola))}</span>
          </div>
          <p className="text-xs text-combina-text-muted">Taxa de entrega e o total final aparecem na confirmação do pedido.</p>
          <Link href={sacola.fornecedor.href} prefetch={prefetchAgora(sacola.fornecedor.href)} className="sticky bottom-0 inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-combina-primary px-6 font-extrabold text-white shadow-marca hover:bg-combina-primary-hover">
            Continuar o pedido • {formatarReais(totalValor(sacola))}
          </Link>
        </>
      )}
    </Folha>
  );
}
