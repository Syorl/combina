'use client';

import { m, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Icone, type NomeIcone } from '@/components/ui/icones';
import { alternarTema } from '@/components/ui/seletor-tema';
import { toast } from '@/components/ui/toasts';
import { useVoltarFecha } from '@/components/ui/voltar-fecha';
import { AtalhosGlobais } from './atalhos';
import { buscarGlobal, type GrupoBusca, type ResultadoBusca } from './actions';
import { filtrarComandos, simplificar, type PerfilBusca } from './comandos';

const CHAVE_RECENTES = 'combina:busca-recentes';
const MAX_RECENTES = 6;
const ICONE_GRUPO: Record<GrupoBusca, NomeIcone> = { Fornecedores: 'loja', 'Pra agora': 'raio', Eventos: 'calendario', Pedidos: 'documento', Conversas: 'mensagem' };

interface Opcao {
  chave: string;
  grupo: string;
  titulo: string;
  detalhe: string;
  icone: NomeIcone;
  href?: string;
  acao?: 'tema';
  /** Resultados e recentes guardam o destino; ações e páginas não entram nos recentes. */
  recente?: boolean;
}

interface Recente {
  titulo: string;
  detalhe: string;
  href: string;
  icone: NomeIcone;
}

function lerRecentes(): Recente[] {
  try {
    const bruto = JSON.parse(localStorage.getItem(CHAVE_RECENTES) ?? '[]') as Recente[];
    // Só caminhos internos: o que está no armazenamento do navegador não é confiável.
    return bruto.filter((r) => typeof r?.href === 'string' && r.href.startsWith('/') && !r.href.startsWith('//') && typeof r.titulo === 'string').slice(0, MAX_RECENTES);
  } catch {
    return [];
  }
}

function guardarRecente(r: Recente) {
  try {
    const novos = [r, ...lerRecentes().filter((x) => x.href !== r.href)].slice(0, MAX_RECENTES);
    localStorage.setItem(CHAVE_RECENTES, JSON.stringify(novos));
  } catch {
    /* sem armazenamento: só não lembra */
  }
}

/** Destaca o trecho que casou com a busca, sem diferenciar acentos nem maiúsculas. */
function Destaque({ texto, termo }: { texto: string; termo: string }) {
  const alvo = simplificar(termo.trim());
  const i = alvo ? simplificar(texto).indexOf(alvo) : -1;
  if (i < 0) return <>{texto}</>;
  return (
    <>
      {texto.slice(0, i)}
      <mark className="rounded bg-combina-primary-light px-0.5 text-combina-primary-dark">{texto.slice(i, i + alvo.length)}</mark>
      {texto.slice(i + alvo.length)}
    </>
  );
}

/** Paleta de comandos (Ctrl/⌘+K ou /): busca no que o perfil pode ver, páginas e ações rápidas. Tela cheia no celular. */
export function BuscaGlobal({ perfil }: { perfil: PerfilBusca }) {
  const reduzido = useReducedMotion();
  const dialogo = useRef<HTMLDialogElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const idLista = useId();
  const [aberta, setAberta] = useState(false);
  const [termo, setTermo] = useState('');
  const [resultados, setResultados] = useState<ResultadoBusca[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [buscadoPara, setBuscadoPara] = useState('');
  const [ativo, setAtivo] = useState(0);
  const [recentes, setRecentes] = useState<Recente[]>([]);
  const pedido = useRef(0);

  const abrir = useCallback(() => {
    setRecentes(lerRecentes());
    setAberta(true);
  }, []);
  const fechar = useCallback(() => {
    setAberta(false);
    setTermo('');
    setResultados([]);
    setBuscadoPara('');
    setAtivo(0);
  }, []);

  // Ctrl/⌘+K abre de qualquer lugar (inclusive dentro de campos); "/" abre fora de campos.
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (dialogo.current?.open) fechar();
        else abrir();
        return;
      }
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const alvo = e.target instanceof HTMLElement ? e.target : null;
      if (alvo && (alvo.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName))) return;
      if (document.querySelector('dialog[open]')) return;
      e.preventDefault();
      abrir();
    };
    // A busca grande do Início e o campo do centro do topo (f9-07) pedem para abrir a mesma paleta.
    window.addEventListener('keydown', aoTeclar);
    window.addEventListener('combina:abrir-busca', abrir);
    return () => {
      window.removeEventListener('keydown', aoTeclar);
      window.removeEventListener('combina:abrir-busca', abrir);
    };
  }, [abrir, fechar]);

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (aberta && !d.open) {
      d.showModal();
      campo.current?.focus();
    }
    if (!aberta && d.open) d.close();
  }, [aberta]);

  // Busca na API depois de uma pausa na digitação; respostas antigas são descartadas.
  useEffect(() => {
    const t = termo.trim();
    const numero = ++pedido.current;
    if (t.length < 2) return;
    const espera = setTimeout(async () => {
      setBuscando(true);
      const r = await buscarGlobal(t);
      if (numero !== pedido.current) return;
      setResultados(r);
      setBuscadoPara(t);
      setBuscando(false);
    }, 200);
    return () => clearTimeout(espera);
  }, [termo]);

  const consulta = termo.trim();
  const opcoes = useMemo<Opcao[]>(() => {
    const comandos: Opcao[] = filtrarComandos(perfil, consulta).map((c) => ({ chave: c.id, grupo: c.grupo, titulo: c.titulo, detalhe: c.detalhe, icone: c.icone, href: c.href, acao: c.acao }));
    const acoes = comandos.filter((c) => c.grupo === 'Ações rápidas');
    const paginas = comandos.filter((c) => c.grupo === 'Páginas');
    if (consulta.length === 0) {
      const rec: Opcao[] = recentes.map((r) => ({ chave: `r-${r.href}`, grupo: 'Recentes', titulo: r.titulo, detalhe: r.detalhe, icone: r.icone, href: r.href, recente: true }));
      return [...acoes, ...rec];
    }
    const achados: Opcao[] = (consulta.length >= 2 ? resultados : []).map((r) => ({ chave: `${r.grupo}-${r.href}`, grupo: r.grupo, titulo: r.titulo, detalhe: r.detalhe, icone: ICONE_GRUPO[r.grupo], href: r.href, recente: true }));
    return [...achados, ...acoes, ...paginas.slice(0, 5)];
  }, [perfil, consulta, resultados, recentes]);

  // Voltar do aparelho fecha a busca; ir a um resultado desfaz a entrada antes de navegar.
  const { navegar } = useVoltarFecha(aberta, fechar);

  const indice = Math.min(ativo, Math.max(opcoes.length - 1, 0));
  const grupos = [...new Set(opcoes.map((o) => o.grupo))];

  function escolher(o: Opcao) {
    if (o.acao === 'tema') {
      const novo = alternarTema();
      toast(novo === 'escuro' ? 'Tema escuro ligado.' : 'Tema claro ligado.');
      fechar();
      return;
    }
    if (!o.href) return;
    if (o.recente) guardarRecente({ titulo: o.titulo, detalhe: o.detalhe, href: o.href, icone: o.icone });
    navegar(o.href);
    fechar();
  }

  function aoTeclarNoCampo(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (opcoes.length === 0) return;
      const passo = e.key === 'ArrowDown' ? 1 : -1;
      const prox = (indice + passo + opcoes.length) % opcoes.length;
      setAtivo(prox);
      document.getElementById(`${idLista}-op-${prox}`)?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (opcoes[indice]) escolher(opcoes[indice]);
    }
  }

  const duracao = reduzido ? 0 : 0.16;
  const semResultado = consulta.length >= 2 && !buscando && buscadoPara === consulta && opcoes.length === 0;

  return (
    <>
      <button type="button" onClick={abrir} aria-label="Buscar" aria-keyshortcuts="Control+K Meta+K /" title="Buscar (Ctrl+K ou /)" aria-haspopup="dialog" className="flex size-11 items-center justify-center rounded-full hover:bg-combina-background">
        <Icone nome="busca" />
      </button>
      <AtalhosGlobais perfil={perfil} />
      <dialog
        ref={dialogo}
        className="paleta"
        aria-label="Buscar no Combina"
        onCancel={(e) => {
          e.preventDefault();
          fechar();
        }}
        onClick={(e) => {
          if (e.target === dialogo.current) fechar();
        }}
      >
        {aberta ? (
          <m.div initial={{ opacity: 0, y: reduzido ? 0 : 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: duracao }} className="flex h-full max-h-[inherit] flex-col">
            <div className="flex items-center gap-2 border-b border-combina-border-base px-3 py-2 md:px-4">
              <Icone nome="busca" tamanho={20} />
              <label htmlFor={`${idLista}-campo`} className="sr-only">Buscar fornecedores, eventos, pedidos, conversas e páginas</label>
              <input
                ref={campo}
                id={`${idLista}-campo`}
                type="text"
                role="combobox"
                aria-expanded="true"
                aria-controls={idLista}
                aria-autocomplete="list"
                aria-activedescendant={opcoes.length > 0 ? `${idLista}-op-${indice}` : undefined}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                maxLength={60}
                placeholder="Buscar ou digitar um comando…"
                value={termo}
                onChange={(e) => {
                  setTermo(e.target.value);
                  setAtivo(0);
                }}
                onKeyDown={aoTeclarNoCampo}
                className="min-h-12 min-w-0 flex-1 bg-transparent text-base text-combina-dark outline-none placeholder:text-combina-text-muted"
              />
              <kbd className="hidden rounded-md border border-combina-border-focus px-1.5 py-0.5 text-xs font-bold text-combina-text-muted md:inline">Esc</kbd>
              <button type="button" onClick={fechar} aria-label="Fechar busca" className="flex size-11 items-center justify-center rounded-full text-combina-text-muted hover:bg-combina-background">
                <Icone nome="fechar" tamanho={18} />
              </button>
            </div>

            <div role="status" aria-live="polite" className="sr-only">{buscando ? 'Buscando' : consulta.length >= 2 ? `${opcoes.length} resultados` : ''}</div>

            <div className="flex-1 overflow-y-auto overscroll-contain px-2 py-2">
              {semResultado ? <p className="px-3 py-6 text-center text-sm text-combina-text-muted">Nada encontrado para “{consulta}”. Tente outro nome.</p> : null}
              {consulta.length === 0 && opcoes.length === 0 ? <p className="px-3 py-6 text-center text-sm text-combina-text-muted">Digite para buscar. Dica: Ctrl+K abre a busca de qualquer tela.</p> : null}
              <div role="listbox" id={idLista} aria-label="Resultados">
                {grupos.map((g) => (
                  <div key={g} role="group" aria-labelledby={`${idLista}-g-${g}`} className="mb-1">
                    <h3 id={`${idLista}-g-${g}`} className="px-3 pb-1 pt-2 text-xs font-extrabold text-combina-text-muted">{g}</h3>
                    {opcoes.map((o, i) =>
                      o.grupo !== g ? null : (
                        <m.div
                          key={o.chave}
                          id={`${idLista}-op-${i}`}
                          role="option"
                          aria-selected={i === indice}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: duracao, delay: reduzido ? 0 : Math.min(i, 6) * 0.015 }}
                          onMouseMove={() => i !== indice && setAtivo(i)}
                          onClick={() => escolher(o)}
                          className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl px-3 py-2 ${i === indice ? 'bg-combina-primary-light' : ''}`}
                        >
                          <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${i === indice ? 'bg-combina-primary text-white' : 'bg-combina-background text-combina-text-subtle'}`}><Icone nome={o.icone} tamanho={18} /></span>
                          <span className="flex min-w-0 flex-1 flex-col">
                            <span className="truncate text-sm font-bold"><Destaque texto={o.titulo} termo={consulta} /></span>
                            <span className="truncate text-xs text-combina-text-muted"><Destaque texto={o.detalhe} termo={consulta} /></span>
                          </span>
                          {i === indice ? <kbd className="hidden rounded-md border border-combina-border-focus px-1.5 py-0.5 text-xs font-bold text-combina-text-muted md:inline">Enter</kbd> : null}
                        </m.div>
                      ),
                    )}
                  </div>
                ))}
              </div>
            </div>

            <p className="hidden border-t border-combina-border-base px-4 py-2 text-xs text-combina-text-muted md:block">↑ ↓ para navegar · Enter para abrir · Esc para fechar · ? mostra os atalhos</p>
          </m.div>
        ) : null}
      </dialog>
    </>
  );
}
