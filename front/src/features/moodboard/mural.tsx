'use client';

import { AnimatePresence, m } from 'motion/react';
import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { MOLA } from '@/components/ui/movimento';
import { toast } from '@/components/ui/toasts';
import { vibrar } from '@/lib/vibrar';
import type { ItemMoodboard, Moodboard } from '@/types/dominio';
import { anotarNoMoodboard, reordenarMoodboard, tirarDoMoodboard } from './actions';
import { extrairPaleta, textoSobre, type CorPaleta } from './paleta';

/* ===== Paleta ===== */
function Paleta({ itens }: { itens: ItemMoodboard[] }) {
  const [cores, setCores] = useState<CorPaleta[] | null>(null);
  const chave = itens.map((i) => i.fotoId).sort().join(',');
  useEffect(() => {
    let vivo = true;
    void extrairPaleta(itens.map((i) => i.urlMiniatura)).then((c) => vivo && setCores(c));
    return () => {
      vivo = false;
    };
    // A paleta só muda quando o conjunto de fotos muda (reordenar não muda a paleta).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave]);

  const copiar = async (hex: string) => {
    try {
      await navigator.clipboard.writeText(hex);
      toast(`Cor ${hex} copiada.`);
    } catch {
      toast(hex, { tipo: 'info' });
    }
  };

  return (
    <section aria-labelledby="titulo-paleta" className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <h2 id="titulo-paleta" className="font-display text-[17px] font-bold tracking-[-0.2px]">
          Paleta do evento
        </h2>
        <p className="text-xs text-combina-text-muted">Tirada das fotos, aqui no seu aparelho. Toque para copiar.</p>
      </div>
      <div className="flex h-24 overflow-hidden rounded-[22px] shadow-card md:h-28" aria-busy={cores === null}>
        {cores === null ? (
          <div className="esqueleto size-full" />
        ) : cores.length === 0 ? (
          <p className="grid size-full place-items-center bg-combina-surface text-sm text-combina-text-muted">Sem cores ainda.</p>
        ) : (
          cores.map((c, i) => (
            <m.button
              key={c.hex + i}
              type="button"
              onClick={() => copiar(c.hex)}
              initial={{ opacity: 0, scaleY: 0.6 }}
              animate={{ opacity: 1, scaleY: 1 }}
              transition={{ ...MOLA, delay: i * 0.05 }}
              style={{ backgroundColor: c.hex, color: textoSobre(c.hex), flexGrow: Math.max(0.6, c.peso * 10) }}
              aria-label={`Cor ${c.hex}, copiar`}
              className="sem-pilula group relative flex min-w-[44px] basis-0 items-end p-2 text-left transition-[flex-grow] duration-300 hover:!grow-[3] focus-visible:!grow-[3]"
            >
              <span className="text-[11px] font-bold uppercase opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">{c.hex}</span>
            </m.button>
          ))
        )}
      </div>
      {cores && cores.length > 0 ? (
        <ul className="flex flex-wrap gap-1.5" aria-label="Cores dominantes">
          {cores.map((c) => (
            <li key={c.hex}>
              <button type="button" onClick={() => copiar(c.hex)} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-combina-border-base bg-combina-surface pl-1 pr-3 text-xs font-bold uppercase tabular-nums">
                <span aria-hidden="true" className="size-6 rounded-full ring-1 ring-black/10" style={{ backgroundColor: c.hex }} />
                {c.hex}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/* ===== Nota da foto (até 140) ===== */
function Nota({ eventoId, item, podeEditar, aoSalvar }: { eventoId: string; item: ItemMoodboard; podeEditar: boolean; aoSalvar: (i: ItemMoodboard) => void }) {
  const [texto, setTexto] = useState(item.nota ?? '');
  const [, iniciar] = useTransition();
  if (!podeEditar) return item.nota ? <p className="px-3 pb-3 pt-2 text-[13px] leading-[18px] text-combina-text-subtle">“{item.nota}”</p> : null;
  const salvar = () => {
    if ((item.nota ?? '') === texto.trim()) return;
    iniciar(async () => {
      const r = await anotarNoMoodboard(eventoId, item.id, texto);
      if (!r.ok) return void toast(r.erro, { tipo: 'erro' });
      aoSalvar(r.dados);
    });
  };
  return (
    <label className="relative block px-2 pb-2 pt-1.5">
      <span className="sr-only">Nota sobre a foto de {item.fornecedor.nomeComercial}</span>
      <textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value.slice(0, 140))}
        onBlur={salvar}
        rows={texto.length > 50 ? 3 : 1}
        maxLength={140}
        placeholder="Anote o que gostou…"
        className="block w-full resize-none rounded-xl bg-transparent px-2 py-1.5 text-[13px] leading-[18px] text-combina-text-subtle outline-none placeholder:text-combina-text-muted focus:bg-combina-background"
      />
      {texto.length > 100 ? <span className="absolute bottom-3 right-4 text-[10px] font-bold tabular-nums text-combina-text-muted">{140 - texto.length}</span> : null}
    </label>
  );
}

/** Linhas de 8 px que a foto ocupa na grade (proporção real + espaço da nota). */
const vaos = (i: ItemMoodboard, podeEditar: boolean) => Math.round(28 * (i.altura / Math.max(1, i.largura))) + (podeEditar || i.nota ? 7 : 3);

/* ===== Mural ===== */
export function Mural({ inicial, voltar }: { inicial: Moodboard; voltar?: { href: string; rotulo: string } }) {
  const { podeEditar, evento } = inicial;
  const [itens, setItens] = useState(inicial.itens);
  const [pegando, setPegando] = useState<string | null>(null); // teclado
  const [arrastando, setArrastando] = useState<string | null>(null); // ponteiro
  const [anuncio, setAnuncio] = useState('');
  const [, iniciar] = useTransition();
  const ordemSalva = useRef(inicial.itens.map((i) => i.id).join(','));

  const persistir = (lista: ItemMoodboard[]) => {
    const ids = lista.map((i) => i.id);
    if (ids.join(',') === ordemSalva.current) return;
    ordemSalva.current = ids.join(',');
    iniciar(async () => {
      const r = await reordenarMoodboard(evento.id, ids);
      if (!r.ok) toast(r.erro, { tipo: 'erro' });
    });
  };

  const mover = (id: string, para: number) =>
    setItens((lista) => {
      const de = lista.findIndex((i) => i.id === id);
      const alvo = Math.max(0, Math.min(lista.length - 1, para));
      if (de < 0 || de === alvo) return lista;
      const nova = [...lista];
      const [x] = nova.splice(de, 1);
      nova.splice(alvo, 0, x);
      return nova;
    });

  /* Arrastar com ponteiro (mouse e toque): a foto sob o dedo troca de lugar com a arrastada. */
  useEffect(() => {
    if (!arrastando) return;
    const aoMover = (e: PointerEvent) => {
      const alvo = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>('[data-item-moodboard]');
      const id = alvo?.dataset.itemMoodboard;
      if (!id || id === arrastando) return;
      setItens((lista) => {
        const para = lista.findIndex((i) => i.id === id);
        const de = lista.findIndex((i) => i.id === arrastando);
        if (para < 0 || de < 0) return lista;
        const nova = [...lista];
        const [x] = nova.splice(de, 1);
        nova.splice(para, 0, x);
        return nova;
      });
    };
    const aoSoltar = () => {
      setArrastando(null);
      vibrar(6);
      setItens((lista) => {
        persistir(lista);
        return lista;
      });
    };
    window.addEventListener('pointermove', aoMover);
    window.addEventListener('pointerup', aoSoltar, { once: true });
    window.addEventListener('pointercancel', aoSoltar, { once: true });
    return () => {
      window.removeEventListener('pointermove', aoMover);
      window.removeEventListener('pointerup', aoSoltar);
      window.removeEventListener('pointercancel', aoSoltar);
    };
    // persistir lê a ref; não precisa reassinar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrastando]);

  /* Teclado: Espaço/Enter pega e solta; setas movem; Esc devolve. */
  const teclaAlca = (e: React.KeyboardEvent, item: ItemMoodboard) => {
    const pos = itens.findIndex((i) => i.id === item.id);
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (pegando === item.id) {
        setPegando(null);
        persistir(itens);
        setAnuncio(`Foto solta na posição ${pos + 1} de ${itens.length}.`);
      } else {
        setPegando(item.id);
        setAnuncio(`Foto de ${item.fornecedor.nomeComercial} pega, posição ${pos + 1} de ${itens.length}. Use as setas para mover e Espaço para soltar.`);
      }
      return;
    }
    if (pegando !== item.id) return;
    const passo = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (passo !== undefined || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      const para = e.key === 'Home' ? 0 : e.key === 'End' ? itens.length - 1 : pos + passo!;
      mover(item.id, para);
      setAnuncio(`Posição ${Math.max(1, Math.min(itens.length, para + 1))} de ${itens.length}.`);
      requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-alca="${item.id}"]`)?.focus());
    }
    if (e.key === 'Escape') {
      setPegando(null);
      setItens(inicial.itens.filter((i) => itens.some((x) => x.id === i.id)));
      setAnuncio('Movimento cancelado.');
    }
  };

  const remover = (item: ItemMoodboard) =>
    iniciar(async () => {
      const r = await tirarDoMoodboard(evento.id, item.id);
      if (!r.ok) return void toast(r.erro, { tipo: 'erro' });
      setItens((l) => l.filter((i) => i.id !== item.id));
      ordemSalva.current = itens.filter((i) => i.id !== item.id).map((i) => i.id).join(',');
      toast('Foto tirada do moodboard.');
    });

  const copiarLink = async () => {
    const url = `${window.location.origin}/organizador/eventos/${evento.id}/moodboard`;
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copiado. Quem é da equipe do evento consegue ver.');
    } catch {
      toast(url, { tipo: 'info' });
    }
  };

  if (itens.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-[28px] border-2 border-dashed border-combina-border-focus px-6 py-14 text-center">
        <span aria-hidden="true" className="moodboard-vazio grid size-20 place-items-center rounded-[26px] text-4xl">
          ♡
        </span>
        <h2 className="font-display text-xl font-bold">Seu mural começa no portfólio</h2>
        <p className="max-w-sm text-sm text-combina-text-muted">Nas lojas dos fornecedores, toque no coração das fotos que têm a cara do seu evento. Elas aparecem aqui, com a paleta de cores tirada delas.</p>
        {podeEditar ? (
          <Link href="/organizador/marketplace" className="inline-flex min-h-12 items-center rounded-full bg-combina-primary px-6 font-bold text-combina-on-primary hover:bg-combina-primary-hover">
            Ver fornecedores
          </Link>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Paleta itens={itens} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-combina-text-muted">
          {itens.length} {itens.length === 1 ? 'foto' : 'fotos'} de {new Set(itens.map((i) => i.fornecedor.id)).size} {new Set(itens.map((i) => i.fornecedor.id)).size === 1 ? 'loja' : 'lojas'}
          {podeEditar ? ' · arraste pela alça ou use Espaço e as setas para reordenar' : ''}
        </p>
        <div className="flex flex-wrap gap-2">
          {voltar ? (
            <Link href={voltar.href} className="inline-flex min-h-11 items-center rounded-full border-[1.5px] border-combina-border-focus px-4 text-sm font-bold hover:bg-combina-background">
              {voltar.rotulo}
            </Link>
          ) : null}
          {podeEditar ? (
            <button type="button" onClick={copiarLink} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-combina-dark px-4 text-sm font-bold text-white">
              <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
              </svg>
              Copiar link para a equipe
            </button>
          ) : null}
        </div>
      </div>

      <p className="sr-only" aria-live="assertive">
        {anuncio}
      </p>

      <ul
        aria-label={`Moodboard de ${evento.nome}`}
        className={`grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 ${arrastando ? 'cursor-grabbing select-none' : ''}`}
        style={{ gridAutoRows: '8px' }}
      >
        <AnimatePresence initial={false}>
          {itens.map((item, i) => {
            const ativo = pegando === item.id || arrastando === item.id;
            return (
              <m.li
                key={item.id}
                layout
                data-item-moodboard={item.id}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: ativo ? 1.03 : 1, rotate: ativo ? (i % 2 ? 1.2 : -1.2) : 0 }}
                exit={{ opacity: 0, scale: 0.85 }}
                transition={MOLA}
                style={{ gridRowEnd: `span ${vaos(item, podeEditar)}`, zIndex: ativo ? 5 : undefined }}
                className={`group relative flex flex-col overflow-hidden rounded-[20px] bg-combina-surface ${ativo ? 'shadow-dropdown ring-2 ring-combina-primary' : 'shadow-card'}`}
              >
                <div className="relative min-h-0 flex-1 overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element -- rota própria da API (imagem já otimizada) */}
                  <img src={item.urlMiniatura} alt={item.descricaoAlt ?? `Foto de ${item.fornecedor.nomeComercial}`} draggable={false} loading="lazy" className="size-full object-cover" />
                  <Link
                    href={`/organizador/marketplace/${item.fornecedor.id}`}
                    className="vidro-fino absolute bottom-2 left-2 max-w-[calc(100%-1rem)] truncate rounded-full px-2.5 py-1 text-[11px] font-bold text-combina-dark"
                  >
                    {item.fornecedor.nomeComercial}
                  </Link>
                  {podeEditar ? (
                    <div className="absolute right-2 top-2 flex gap-1.5 opacity-100 transition-opacity md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
                      <button
                        type="button"
                        data-alca={item.id}
                        aria-label={`Mover foto de ${item.fornecedor.nomeComercial} (posição ${i + 1} de ${itens.length})`}
                        aria-pressed={pegando === item.id}
                        aria-describedby="ajuda-mover"
                        onKeyDown={(e) => teclaAlca(e, item)}
                        onPointerDown={(e) => {
                          if (e.button !== 0) return;
                          e.preventDefault();
                          setArrastando(item.id);
                        }}
                        className="vidro-fino grid size-9 cursor-grab touch-none place-items-center rounded-full text-combina-dark shadow-card active:cursor-grabbing"
                      >
                        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="currentColor">
                          {[6, 12, 18].flatMap((y) => [9, 15].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.6" />))}
                        </svg>
                      </button>
                      <button type="button" onClick={() => remover(item)} aria-label={`Tirar do moodboard a foto de ${item.fornecedor.nomeComercial}`} className="vidro-fino grid size-9 place-items-center rounded-full text-combina-dark shadow-card hover:text-combina-danger-text">
                        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                          <path d="M18 6 6 18M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  ) : null}
                </div>
                <Nota eventoId={evento.id} item={item} podeEditar={podeEditar} aoSalvar={(novo) => setItens((l) => l.map((x) => (x.id === novo.id ? { ...x, nota: novo.nota } : x)))} />
              </m.li>
            );
          })}
        </AnimatePresence>
      </ul>
      {podeEditar ? (
        <p id="ajuda-mover" className="sr-only">
          Espaço ou Enter pega a foto; as setas mudam a posição; Espaço solta; Esc cancela.
        </p>
      ) : null}
    </div>
  );
}
