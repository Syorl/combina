'use client';

import { AnimatePresence, m } from 'motion/react';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, useSyncExternalStore, useTransition } from 'react';
import { CampoHora } from '@/components/ui/campo-hora';
import { CampoNumero } from '@/components/ui/campo-numero';
import { Icone } from '@/components/ui/icones';
import { MOLA } from '@/components/ui/movimento';
import { Selecao } from '@/components/ui/selecao';
import { toast } from '@/components/ui/toasts';
import type { CategoriaAgora, ComboAgora, LinhaCalculo, ModoAgora, RascunhoAgora } from '@/types/agora-cliente';
import { calcularQuantidades, interpretarFrase } from './actions';
import { horaCurta } from './pecas';
import { calcularLocal, CATEGORIAS_AGORA, emojiDoCombo, horarioDaFrase, LISTA_CATEGORIAS, MODOS_AGORA } from './rotulos';

export interface FiltrosAgora {
  categoria?: CategoriaAgora;
  modo?: ModoAgora;
  combo?: string;
  pessoas?: number;
  horario?: string; // "HH:MM"
  vista?: 'lista' | 'radar';
}

/** Monta a URL do Agora mantendo os filtros (valores vazios saem da query). */
export function urlAgora(f: FiltrosAgora, ancora = 'abertos'): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v !== undefined && v !== '' && v !== null) p.set(k, String(v));
  const q = p.toString();
  return `/agora${q ? `?${q}` : ''}${ancora ? `#${ancora}` : ''}`;
}

const EXEMPLOS = ['pizza e cerveja pra 8, aqui em casa, em 1 hora', 'gelo e carvão pra churrasco agora', 'mesa pra 6 no bar às 20h', 'bolo de aniversário pra 15 pessoas hoje'];

/* ===== Voz (Web Speech API, só quando o navegador tem) ===== */
type Reconhecedor = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};
type ConstrutorReconhecedor = new () => Reconhecedor;
const construtorVoz = (): ConstrutorReconhecedor | null => {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: ConstrutorReconhecedor; webkitSpeechRecognition?: ConstrutorReconhecedor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};
const nada = () => () => {};

function BotaoVoz({ aoOuvir, aoTerminar }: { aoOuvir: (t: string) => void; aoTerminar: (t: string) => void }) {
  const temVoz = useSyncExternalStore(nada, () => construtorVoz() !== null, () => false);
  const [ouvindo, setOuvindo] = useState(false);
  const rec = useRef<Reconhecedor | null>(null);
  const ultimo = useRef('');
  useEffect(() => () => rec.current?.stop(), []);
  if (!temVoz) return null;
  const alternar = () => {
    if (ouvindo) {
      rec.current?.stop();
      return;
    }
    const C = construtorVoz();
    if (!C) return;
    const r = new C();
    r.lang = 'pt-BR';
    r.interimResults = true;
    r.continuous = false;
    ultimo.current = '';
    r.onresult = (e) => {
      const texto = Array.from(e.results).map((res) => res[0]?.transcript ?? '').join(' ').trim();
      ultimo.current = texto;
      aoOuvir(texto);
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed') toast('Libere o microfone no navegador para falar o pedido.', { tipo: 'erro' });
    };
    r.onend = () => {
      setOuvindo(false);
      if (ultimo.current) aoTerminar(ultimo.current);
    };
    rec.current = r;
    setOuvindo(true);
    r.start();
  };
  return (
    <button
      type="button"
      onClick={alternar}
      aria-pressed={ouvindo}
      aria-label={ouvindo ? 'Parar de ouvir' : 'Falar o pedido'}
      className={`relative grid size-12 shrink-0 place-items-center rounded-full transition-colors ${ouvindo ? 'bg-combina-primary text-combina-on-primary' : 'bg-combina-background text-combina-dark hover:bg-combina-primary-light'}`}
    >
      {ouvindo ? <span aria-hidden="true" className="agora-onda absolute inset-0 rounded-full" /> : null}
      <svg aria-hidden="true" viewBox="0 0 24 24" className="relative size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
        <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3" />
      </svg>
    </button>
  );
}

/* ===== Campo da frase + rascunho editável ===== */
function Frase({ filtros }: { filtros: FiltrosAgora }) {
  const router = useRouter();
  const id = useId();
  const [texto, setTexto] = useState('');
  const [rascunho, setRascunho] = useState<RascunhoAgora | null>(null);
  const [pendente, iniciar] = useTransition();

  const interpretar = (frase: string) => {
    if (frase.trim().length < 3) return;
    iniciar(async () => {
      const r = await interpretarFrase(frase);
      if (!r.ok) {
        toast(r.erro, { tipo: 'erro' });
        return;
      }
      setRascunho({ ...r.dados, horario: horarioDaFrase(r.dados.horario) });
    });
  };

  const hora = rascunho?.horario ? horaCurta(rascunho.horario) : '';
  const aplicar = (destino: 'abertos' | 'chamado') => {
    if (!rascunho) return;
    const f: FiltrosAgora = {
      categoria: rascunho.categorias[0],
      modo: rascunho.modo ?? undefined,
      pessoas: rascunho.pessoas ?? undefined,
      horario: hora || undefined,
      combo: rascunho.combo ?? filtros.combo,
    };
    if (destino === 'chamado') {
      const p = new URLSearchParams({ descricao: texto.slice(0, 200), categorias: rascunho.categorias.join(','), ...(f.pessoas ? { pessoas: String(f.pessoas) } : {}), ...(f.horario ? { horario: f.horario } : {}) });
      router.push(`/agora/chamado?${p}`);
      return;
    }
    router.push(urlAgora(f));
  };

  const alternarCategoria = (c: CategoriaAgora) =>
    setRascunho((r) => (r ? { ...r, categorias: r.categorias.includes(c) ? r.categorias.filter((x) => x !== c) : [...r.categorias, c] } : r));

  const definirHora = (hhmm: string) =>
    setRascunho((r) => {
      if (!r) return r;
      if (!/^\d{2}:\d{2}$/.test(hhmm)) return { ...r, horario: null };
      const [h, mi] = hhmm.split(':').map(Number);
      const d = new Date();
      d.setHours(h, mi, 0, 0);
      if (d.getTime() < Date.now() - 60_000) d.setDate(d.getDate() + 1);
      return { ...r, horario: d.toISOString() };
    });

  return (
    <div className="flex flex-col gap-3">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          interpretar(texto);
        }}
        className="flex items-center gap-2 rounded-full bg-combina-surface p-1.5 pl-5 shadow-marca ring-1 ring-combina-border-base focus-within:ring-2 focus-within:ring-combina-primary"
      >
        <label htmlFor={id} className="sr-only">
          O que você quer agora?
        </label>
        <input
          id={id}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={300}
          autoComplete="off"
          enterKeyHint="go"
          placeholder="O que você quer agora?"
          className="min-w-0 flex-1 bg-transparent py-2.5 text-[17px] font-semibold text-combina-dark outline-none placeholder:font-medium placeholder:text-combina-text-muted"
        />
        <BotaoVoz aoOuvir={setTexto} aoTerminar={interpretar} />
        <button type="submit" disabled={pendente || texto.trim().length < 3} className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full bg-combina-primary px-5 font-bold text-combina-on-primary transition-colors hover:bg-combina-primary-hover disabled:opacity-50">
          {pendente ? <span aria-hidden="true" className="spinner size-4 rounded-full border-2 border-white/40 border-t-white" /> : <Icone nome="seta" tamanho={18} />}
          <span className="hidden sm:inline">Montar</span>
          <span className="sr-only sm:hidden">Montar</span>
        </button>
      </form>
      {!rascunho ? (
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          <span className="text-combina-text-muted">Tente:</span>
          {EXEMPLOS.slice(0, 3).map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => {
                setTexto(e);
                interpretar(e);
              }}
              className="rounded-full border border-combina-border-base bg-combina-surface px-3 py-1.5 text-[13px] font-semibold text-combina-text-subtle transition-colors hover:border-combina-primary hover:text-combina-primary-dark"
            >
              “{e}”
            </button>
          ))}
        </div>
      ) : null}
      <AnimatePresence initial={false}>
        {rascunho ? (
          <m.section
            key="rascunho"
            aria-label="Rascunho do pedido"
            initial={{ opacity: 0, y: -8, height: 0 }}
            animate={{ opacity: 1, y: 0, height: 'auto' }}
            exit={{ opacity: 0, y: -8, height: 0 }}
            transition={MOLA}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-4 rounded-[24px] border border-combina-border-base bg-combina-surface p-4 md:p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold">Entendi assim. Confere?</h2>
                  <p className="text-sm text-combina-text-muted">Mude o que quiser antes de procurar.</p>
                </div>
                <button type="button" onClick={() => setRascunho(null)} aria-label="Descartar rascunho" className="grid size-10 place-items-center rounded-full text-combina-text-muted hover:bg-combina-background">
                  <Icone nome="fechar" tamanho={18} />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="O que você quer">
                {LISTA_CATEGORIAS.map((c) => {
                  const on = rascunho.categorias.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      aria-pressed={on}
                      onClick={() => alternarCategoria(c)}
                      className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-bold transition-colors ${on ? 'bg-combina-dark text-white' : 'bg-combina-background text-combina-text-subtle hover:bg-combina-primary-light'}`}
                    >
                      <span aria-hidden="true">{CATEGORIAS_AGORA[c].emoji}</span>
                      {CATEGORIAS_AGORA[c].rotulo}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-3">
                <CampoNumero id="rascunho-pessoas" rotulo="Pessoas" min={1} max={500} value={rascunho.pessoas ?? ''} onChange={(v) => setRascunho((r) => (r ? { ...r, pessoas: v ? Number(v) : null } : r))} />
                <CampoHora id="rascunho-horario" rotulo="Para quando" value={hora} onChange={definirHora} limpavel />
                <Selecao
                  id="rascunho-modo"
                  rotulo="Como"
                  vazio="Tanto faz"
                  value={rascunho.modo ?? ''}
                  opcoes={[
                    ['ENTREGA', MODOS_AGORA.ENTREGA, 'caixa'],
                    ['RETIRADA', MODOS_AGORA.RETIRADA, 'loja'],
                    ['RESERVA', MODOS_AGORA.RESERVA, 'calendario'],
                  ]}
                  aoMudar={(v) => setRascunho((r) => (r ? { ...r, modo: (v || null) as ModoAgora | null } : r))}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => aplicar('abertos')} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-combina-primary px-5 font-bold text-combina-on-primary hover:bg-combina-primary-hover">
                  <Icone nome="busca" tamanho={18} /> Ver quem está aberto
                </button>
                <button type="button" onClick={() => aplicar('chamado')} className="inline-flex min-h-12 items-center gap-2 rounded-full border-[1.5px] border-combina-border-focus bg-combina-surface px-5 font-bold hover:bg-combina-background">
                  <Icone nome="usuarios" tamanho={18} /> Mandar pra vários
                </button>
              </div>
            </div>
          </m.section>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/* ===== Combos prontos ===== */
function Combos({ combos, filtros }: { combos: ComboAgora[]; filtros: FiltrosAgora }) {
  const router = useRouter();
  return (
    <section aria-labelledby="titulo-combos" className="flex flex-col gap-3">
      <h2 id="titulo-combos" className="font-display text-[17px] font-bold tracking-[-0.2px]">
        Combos prontos
      </h2>
      <ul className="carrossel -mx-4 px-4 pb-1 md:mx-0 md:grid md:grid-cols-5 md:px-0">
        {combos.map((c, i) => {
          const ativo = filtros.combo === c.id;
          return (
            <li key={c.id} className="w-[46%] min-w-[150px] sm:w-[30%] md:w-auto">
              <button
                type="button"
                aria-pressed={ativo}
                onClick={() => router.push(urlAgora(ativo ? { ...filtros, combo: undefined, categoria: undefined } : { ...filtros, combo: c.id, categoria: c.categorias[0] }))}
                style={{ '--i': i } as React.CSSProperties}
                className={`sem-pilula anim-cascata comprime group flex h-full w-full flex-col items-start gap-2 rounded-[22px] p-4 text-left transition-colors ${ativo ? 'bg-combina-dark text-white' : 'bg-combina-surface shadow-card hover:shadow-hover'}`}
              >
                <span aria-hidden="true" className={`grid size-12 place-items-center rounded-2xl text-2xl transition-transform group-hover:-rotate-6 group-hover:scale-110 ${ativo ? 'bg-white/10' : 'bg-combina-primary-light'}`}>
                  {emojiDoCombo(c)}
                </span>
                <span className="text-[15px] font-bold leading-5">{c.nome}</span>
                {c.descricao ? <span className={`line-clamp-2 text-xs leading-4 ${ativo ? 'opacity-75' : 'text-combina-text-muted'}`}>{c.descricao}</span> : null}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ===== Calculadora (pessoas × horas) ===== */
function Passo({ rotulo, valor, min, max, aoMudar, sufixo }: { rotulo: string; valor: number; min: number; max: number; aoMudar: (n: number) => void; sufixo: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-combina-background p-2 pl-4">
      <span className="text-sm font-bold text-combina-text-subtle">{rotulo}</span>
      <div className="flex items-center gap-1">
        <button type="button" onClick={() => aoMudar(Math.max(min, valor - 1))} disabled={valor <= min} aria-label={`Menos ${rotulo.toLowerCase()}`} className="grid size-10 place-items-center rounded-full bg-combina-surface text-lg font-bold shadow-card disabled:opacity-40">
          −
        </button>
        <output aria-live="polite" className="w-16 text-center text-lg font-bold tabular-nums">
          {valor}
          <span className="ml-0.5 text-xs font-bold text-combina-text-muted">{sufixo}</span>
        </output>
        <button type="button" onClick={() => aoMudar(Math.min(max, valor + 1))} disabled={valor >= max} aria-label={`Mais ${rotulo.toLowerCase()}`} className="grid size-10 place-items-center rounded-full bg-combina-surface text-lg font-bold shadow-card disabled:opacity-40">
          +
        </button>
      </div>
    </div>
  );
}

const fmtQtd = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','));

function Calculadora({ filtros }: { filtros: FiltrosAgora }) {
  const [pessoas, setPessoas] = useState(filtros.pessoas && filtros.pessoas > 0 ? Math.min(filtros.pessoas, 200) : 8);
  const [horas, setHoras] = useState(3);
  const [servidor, setServidor] = useState<{ chave: string; linhas: LinhaCalculo[] } | null>(null);
  const chave = `${pessoas}-${horas}-${filtros.combo ?? ''}`;
  const primeiraVez = useRef(true);

  useEffect(() => {
    // Na carga inicial já temos o cálculo local idêntico; evita disparar Server Action no caminho crítico.
    if (primeiraVez.current) {
      primeiraVez.current = false;
      return;
    }
    const t = setTimeout(async () => {
      const r = await calcularQuantidades(pessoas, horas, filtros.combo);
      if (r.ok && Array.isArray(r.dados.itens)) setServidor({ chave, linhas: r.dados.itens });
    }, 250);
    return () => clearTimeout(t);
  }, [pessoas, horas, filtros.combo, chave]);

  // Prévia instantânea com as mesmas regras; a resposta da API substitui quando chega.
  const linhas = servidor?.chave === chave ? servidor.linhas : calcularLocal(pessoas, horas, filtros.combo);

  return (
    <section aria-labelledby="titulo-calc" className="flex flex-col gap-3 rounded-[24px] bg-combina-surface p-4 shadow-card md:p-5">
      <div>
        <h2 id="titulo-calc" className="font-display text-[17px] font-bold tracking-[-0.2px]">
          Quanto pedir?
        </h2>
        <p className="text-sm text-combina-text-muted">Uma conta rápida para não faltar nem sobrar.</p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:grid-cols-2">
        <Passo rotulo="Pessoas" valor={pessoas} min={1} max={200} aoMudar={setPessoas} sufixo="" />
        <Passo rotulo="Horas" valor={horas} min={1} max={12} aoMudar={setHoras} sufixo="h" />
      </div>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {linhas.map((l) => (
          <li key={l.chave} className="flex flex-col rounded-2xl border border-combina-border-light px-3 py-2.5">
            <span className="text-xs font-semibold text-combina-text-muted">
              <span aria-hidden="true">{l.categoria ? CATEGORIAS_AGORA[l.categoria]?.emoji : '•'} </span>
              {l.rotulo}
            </span>
            <m.span key={`${l.chave}-${l.quantidade}`} initial={{ opacity: 0.4, y: 4 }} animate={{ opacity: 1, y: 0 }} transition={MOLA} className="text-xl font-bold tabular-nums">
              {fmtQtd(l.quantidade)} <span className="text-xs font-bold text-combina-text-muted">{l.unidade}</span>
            </m.span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function TopoAgora({ combos, filtros }: { combos: ComboAgora[]; filtros: FiltrosAgora }) {
  return (
    <div className="flex flex-col gap-6">
      <Frase filtros={filtros} />
      <Combos combos={combos} filtros={filtros} />
      <Calculadora filtros={filtros} key={filtros.combo ?? 'sem-combo'} />
    </div>
  );
}
