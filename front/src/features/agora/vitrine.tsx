'use client';

import { AnimatePresence, m } from 'motion/react';
import Link from 'next/link';
import { useId, useState } from 'react';
import { LogoFornecedor } from '@/components/ui/logo-fornecedor';
import { MOLA } from '@/components/ui/movimento';
import { formatarBRL, rotuloDistancia } from '@/lib/formatar';
import type { FornecedorAberto, OfertaRelampago } from '@/types/agora-cliente';
import { fechaAs, mmss, Nota, SelosAgora, useAgora } from './pecas';
import { CATEGORIAS_AGORA, LISTA_CATEGORIAS, MODOS_AGORA } from './rotulos';
import { urlAgora, type FiltrosAgora } from './topo';

/** Link para o cardápio levando pessoas/horário/modo escolhidos. */
export function urlCardapio(id: string, f: FiltrosAgora): string {
  const p = new URLSearchParams();
  if (f.pessoas) p.set('pessoas', String(f.pessoas));
  if (f.horario) p.set('horario', f.horario);
  if (f.modo) p.set('modo', f.modo);
  const q = p.toString();
  return `/agora/fornecedores/${id}${q ? `?${q}` : ''}`;
}

/* ===== Ofertas relâmpago ===== */
function CartaoOferta({ o, agora, filtros, indice }: { o: OfertaRelampago; agora: number; filtros: FiltrosAgora; indice: number }) {
  const resta = agora ? new Date(o.validaAte).getTime() - agora : Number.NaN;
  const acabou = agora > 0 && resta <= 0;
  const urgente = resta > 0 && resta < 10 * 60_000;
  return (
    <li className="w-[78%] max-w-[320px] sm:w-[300px]" style={{ '--i': indice } as React.CSSProperties}>
      <Link
        href={urlCardapio(o.perfilFornecedorId, filtros)}
        aria-disabled={acabou}
        className={`anim-cascata comprime relative flex h-full flex-col gap-3 overflow-hidden rounded-[22px] bg-combina-dark p-4 text-white ${acabou ? 'pointer-events-none opacity-50' : ''}`}
      >
        <span aria-hidden="true" className="agora-faisca pointer-events-none absolute -right-8 -top-10 size-36 rounded-full" />
        <span className="relative flex items-center gap-2">
          <LogoFornecedor logoUrl={o.logoUrl} tamanho="size-9" />
          <span className="min-w-0 truncate text-xs font-bold opacity-80">{o.nomeFornecedor}</span>
        </span>
        <span className="relative text-[17px] font-bold leading-6">{o.titulo}</span>
        <span className="relative mt-auto flex items-end justify-between gap-2">
          <span className="flex flex-col">
            {o.precoPromocional ? (
              <>
                {o.precoOriginal ? <s className="text-xs opacity-60">{formatarBRL(o.precoOriginal)}</s> : null}
                <span className="text-xl font-bold">{formatarBRL(o.precoPromocional)}</span>
              </>
            ) : o.percentualDesconto ? (
              <span className="text-xl font-bold">−{o.percentualDesconto}%</span>
            ) : null}
            {o.minimoPessoas ? <span className="text-[11px] opacity-70">a partir de {o.minimoPessoas} pessoas</span> : null}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-bold tabular-nums ${urgente ? 'bg-combina-primary text-combina-on-primary' : 'bg-white/12 text-white'}`}
            aria-label={acabou ? 'Oferta encerrada' : `Termina em ${mmss(resta)}`}
          >
            <span aria-hidden="true">⏱</span>
            {acabou ? 'Acabou' : agora ? mmss(resta) : '--:--'}
          </span>
        </span>
      </Link>
    </li>
  );
}

export function FaixaOfertas({ ofertas, filtros }: { ofertas: OfertaRelampago[]; filtros: FiltrosAgora }) {
  const agora = useAgora();
  if (ofertas.length === 0) return null;
  return (
    <section aria-labelledby="titulo-ofertas" className="flex flex-col gap-3">
      <h2 id="titulo-ofertas" className="font-display flex items-center gap-2 text-[17px] font-bold tracking-[-0.2px]">
        <span aria-hidden="true" className="agora-raio inline-block">⚡</span> Ofertas relâmpago
      </h2>
      <ul className="carrossel -mx-4 px-4 pb-1 md:mx-0 md:px-0">
        {ofertas.map((o, i) => (
          <CartaoOferta key={o.id} o={o} agora={agora} filtros={filtros} indice={i} />
        ))}
      </ul>
    </section>
  );
}

/* ===== Abertos perto: lista e radar ===== */
const preparo = (min: number | null) => (min ? `${min}–${min + 10} min` : 'Na hora');
const taxa = (f: FornecedorAberto) => (!f.entrega ? 'Só retirada' : Number(f.taxaEntrega) === 0 ? 'Entrega grátis' : `Entrega ${formatarBRL(f.taxaEntrega)}`);

function CartaoAberto({ f, filtros, indice }: { f: FornecedorAberto; filtros: FiltrosAgora; indice: number }) {
  return (
    <li style={{ '--i': indice } as React.CSSProperties} className="anim-cascata">
      <Link href={urlCardapio(f.id, filtros)} className="comprime group flex gap-3 rounded-[22px] bg-combina-surface p-3 shadow-card transition-shadow hover:shadow-hover">
        <span className="relative">
          <LogoFornecedor logoUrl={f.logoUrl} categoria={f.categoria} tamanho="size-[72px]" />
          <span aria-hidden="true" className="absolute -bottom-1 -right-1 size-4 rounded-full border-[3px] border-combina-surface bg-combina-success-text" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-start justify-between gap-2">
            <span className="truncate text-[15px] font-bold group-hover:underline">{f.nomeComercial}</span>
            <Nota nota={f.notaMedia} total={f.totalAvaliacoes} />
          </span>
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold text-combina-text-muted">
            <span>{preparo(f.tempoPreparoMin)}</span>
            <span aria-hidden="true">•</span>
            <span className={Number(f.taxaEntrega) === 0 && f.entrega ? 'font-bold text-combina-success-text' : ''}>{taxa(f)}</span>
            {f.distanciaKm !== null && f.distanciaKm !== undefined ? (
              <>
                <span aria-hidden="true">•</span>
                <span>{rotuloDistancia(f.distanciaKm)}</span>
              </>
            ) : null}
          </span>
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-combina-success-bg px-2 py-0.5 text-[11px] font-bold text-combina-success-text">Fecha às {fechaAs(f.fechaEm)}</span>
            {f.pedidoMinimo ? <span className="text-[11px] font-semibold text-combina-text-muted">mín. {formatarBRL(f.pedidoMinimo)}</span> : null}
            <SelosAgora selos={f.selos} />
          </span>
        </span>
      </Link>
    </li>
  );
}

/** Ângulo estável por fornecedor (o mesmo no servidor e no cliente), espalhando os pontos pelo radar. */
function angulo(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return ((h % 360) * Math.PI) / 180;
}

function Radar({ abertos, filtros }: { abertos: FornecedorAberto[]; filtros: FiltrosAgora }) {
  const [foco, setFoco] = useState<string | null>(null);
  const maxKm = Math.max(3, ...abertos.map((f) => f.distanciaKm ?? 0));
  const aneis = [0.25, 0.5, 0.75, 1];
  const ativo = abertos.find((f) => f.id === foco);
  // Sem bairro escolhido a API não sabe a distância: os pontos seguem a ordem da lista (o primeiro mais perto do centro).
  const semDistancia = abertos.every((f) => f.distanciaKm === null || f.distanciaKm === undefined);
  const raioPonto = (f: FornecedorAberto, i: number) =>
    f.distanciaKm === null || f.distanciaKm === undefined ? 0.3 + (0.5 * i) / Math.max(1, abertos.length - 1) : 0.18 + 0.64 * Math.min(1, f.distanciaKm / maxKm);
  return (
    <div className="flex flex-col gap-3">
      <div className="agora-radar relative mx-auto aspect-square w-full max-w-[520px] overflow-hidden rounded-full">
        <svg aria-hidden="true" viewBox="-100 -100 200 200" className="absolute inset-0 size-full">
          {aneis.map((a) => (
            <circle key={a} r={a * 96} fill="none" className="stroke-combina-border-base" strokeWidth="0.6" strokeDasharray={a === 1 ? undefined : '2 3'} />
          ))}
          <g className="agora-varredura">
            <path d="M0 0 L0 -96 A96 96 0 0 1 67.9 -67.9 Z" className="fill-combina-primary" opacity="0.12" />
          </g>
        </svg>
        {(semDistancia ? [] : aneis.slice(0, 3)).map((a) => (
          <span key={a} aria-hidden="true" className="absolute left-1/2 text-[10px] font-bold text-combina-text-muted" style={{ top: `${50 - a * 48 + 1}%`, transform: 'translateX(-50%)' }}>
            {(maxKm * a).toFixed(maxKm * a < 10 ? 1 : 0).replace('.', ',')} km
          </span>
        ))}
        <span aria-hidden="true" className="absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center">
          <span className="agora-pulso absolute inset-0 rounded-full bg-combina-primary" />
          <span className="relative size-4 rounded-full border-[3px] border-combina-surface bg-combina-primary shadow-marca" />
        </span>
        <ul>
          {abertos.map((f, i) => {
            const r = raioPonto(f, i) * 48;
            // Sem distância, espalha pelo ângulo de ouro para os pontos não se sobreporem.
            const a = semDistancia ? i * 2.39996 + 0.6 : angulo(f.id);
            return (
              <li key={f.id} className="absolute" style={{ left: `${50 + Math.sin(a) * r}%`, top: `${50 - Math.cos(a) * r}%` }}>
                <m.span initial={{ scale: 0, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ ...MOLA, delay: 0.08 * Math.min(i, 10) }} className="block -translate-x-1/2 -translate-y-1/2">
                  <Link
                    href={urlCardapio(f.id, filtros)}
                    onMouseEnter={() => setFoco(f.id)}
                    onFocus={() => setFoco(f.id)}
                    aria-label={`${f.nomeComercial}, ${f.distanciaKm !== null && f.distanciaKm !== undefined ? rotuloDistancia(f.distanciaKm) : 'na sua cidade'}, ${preparo(f.tempoPreparoMin)}`}
                    className={`block rounded-full border-2 bg-combina-surface p-0.5 shadow-hover transition-transform hover:scale-110 ${foco === f.id ? 'scale-110 border-combina-primary' : 'border-combina-surface'}`}
                  >
                    <LogoFornecedor logoUrl={f.logoUrl} categoria={f.categoria} tamanho="size-9 !rounded-full" />
                  </Link>
                </m.span>
              </li>
            );
          })}
        </ul>
      </div>
      <div aria-live="polite" className="min-h-[76px]">
        <AnimatePresence mode="wait">
          {ativo ? (
            <m.div key={ativo.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={MOLA}>
              <ul>
                <CartaoAberto f={ativo} filtros={filtros} indice={0} />
              </ul>
            </m.div>
          ) : (
            <p className="py-6 text-center text-sm text-combina-text-muted">
              Toque num ponto para ver o fornecedor. {semDistancia ? 'Escolha seu bairro no topo para ver as distâncias de verdade.' : 'Quanto mais perto do centro, mais perto de você.'}
            </p>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export function AbertosPerto({ abertos, filtros, local }: { abertos: FornecedorAberto[]; filtros: FiltrosAgora; local: string | null }) {
  const [vista, setVista] = useState<'lista' | 'radar'>(filtros.vista ?? 'lista');
  const grupo = useId();
  const chip = (on: boolean) =>
    `inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-bold transition-colors ${on ? 'bg-combina-dark text-white' : 'bg-combina-surface text-combina-text-subtle shadow-card hover:text-combina-primary-dark'}`;
  return (
    <section id="abertos" aria-labelledby="titulo-abertos" className="flex scroll-mt-20 flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="titulo-abertos" className="font-display flex items-center gap-2 text-[22px] font-bold tracking-[-0.5px] md:text-[26px]">
            <span aria-hidden="true" className="relative inline-flex size-3">
              <span className="agora-pulso absolute inset-0 rounded-full bg-combina-success-text" />
              <span className="relative size-3 rounded-full bg-combina-success-text" />
            </span>
            Abertos perto
          </h2>
          <p className="text-sm text-combina-text-muted">
            {abertos.length === 0 ? 'Ninguém aberto com esses filtros agora.' : `${abertos.length} ${abertos.length === 1 ? 'aberto' : 'abertos'} ${local ? `perto de ${local}` : 'na sua região'}`}
          </p>
        </div>
        <div role="tablist" aria-label="Ver como" className="flex rounded-full bg-combina-background p-1">
          {(['lista', 'radar'] as const).map((v) => (
            <button key={v} role="tab" aria-selected={vista === v} type="button" onClick={() => setVista(v)} className={`relative min-h-10 rounded-full px-4 text-sm font-bold ${vista === v ? 'text-combina-dark' : 'text-combina-text-muted'}`}>
              {vista === v ? <m.span layoutId={`vista-${grupo}`} transition={MOLA} className="absolute inset-0 rounded-full bg-combina-surface shadow-card" /> : null}
              <span className="relative">{v === 'lista' ? 'Lista' : 'Radar'}</span>
            </button>
          ))}
        </div>
      </div>
      <nav aria-label="Filtrar por categoria" className="carrossel -mx-4 gap-2 px-4 py-1 md:mx-0 md:flex-wrap md:px-0">
        <Link scroll={false} href={urlAgora({ ...filtros, categoria: undefined })} aria-current={!filtros.categoria ? 'true' : undefined} className={chip(!filtros.categoria)}>
          Tudo
        </Link>
        {LISTA_CATEGORIAS.map((c) => (
          <Link key={c} scroll={false} href={urlAgora({ ...filtros, categoria: filtros.categoria === c ? undefined : c })} aria-current={filtros.categoria === c ? 'true' : undefined} className={chip(filtros.categoria === c)}>
            <span aria-hidden="true">{CATEGORIAS_AGORA[c].emoji}</span>
            {CATEGORIAS_AGORA[c].rotulo}
          </Link>
        ))}
      </nav>
      <nav aria-label="Filtrar por modo" className="flex flex-wrap gap-2">
        {([undefined, 'ENTREGA', 'RETIRADA', 'RESERVA'] as const).map((mo) => (
          <Link key={mo ?? 'todos'} scroll={false} href={urlAgora({ ...filtros, modo: mo })} aria-current={filtros.modo === mo ? 'true' : undefined} className={`min-h-9 rounded-full border-[1.5px] px-3 py-1.5 text-[13px] font-bold transition-colors ${filtros.modo === mo ? 'border-combina-primary bg-combina-primary-light text-combina-primary-dark' : 'border-combina-border-base text-combina-text-subtle hover:border-combina-primary'}`}>
            {mo ? MODOS_AGORA[mo] : 'Qualquer modo'}
          </Link>
        ))}
      </nav>
      {abertos.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[24px] border border-dashed border-combina-border-focus p-8 text-center">
          <span aria-hidden="true" className="text-4xl">🌙</span>
          <p className="max-w-sm text-sm text-combina-text-muted">Ninguém aberto com esses filtros neste momento. Tire um filtro ou mande um pedido aberto: avisamos quando alguém topar.</p>
          <Link href={urlAgora({}, 'abertos')} className="font-bold text-combina-primary-dark underline underline-offset-2">
            Limpar filtros
          </Link>
        </div>
      ) : vista === 'radar' ? (
        <Radar abertos={abertos} filtros={filtros} />
      ) : (
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
          {abertos.map((f, i) => (
            <CartaoAberto key={f.id} f={f} filtros={filtros} indice={i} />
          ))}
        </ul>
      )}
    </section>
  );
}
