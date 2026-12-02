'use client';

import { m, type PanInfo } from 'motion/react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Avatar } from '@/components/ui/avatar';
import { IlustracaoVazio } from '@/components/ui/ilustracoes';
import { Icone } from '@/components/ui/icones';
import { SeloNota } from '@/components/ui/selo-nota';
import { toast } from '@/components/ui/toasts';
import { silenciarConversa } from '@/features/conta/acoes';
import { arquivarConversa, listarConversas, marcarConversaLida, type FiltroConversas, type ItemConversa } from './actions';
import { atualizarTotal, escutarAvisos, type AvisoConversa } from './ao-vivo';

const FILTROS: Array<[FiltroConversas, string]> = [
  ['todas', 'Todas'],
  ['nao-lidas', 'Não lidas'],
  ['arquivadas', 'Arquivadas'],
];

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';
const LIMITE_ARRASTE = -90; // px para a esquerda que arquivam (celular)

/** "agora", "5 min", "14:32" (hoje), "ontem", dia da semana (até 6 dias) ou "03/11". */
export function horaRelativa(iso: string, agora = new Date()): string {
  const d = new Date(iso);
  const min = Math.floor((agora.getTime() - d.getTime()) / 60_000);
  if (min < 1) return 'agora';
  if (min < 60) return `${min} min`;
  const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', ...o }).format(d);
  const dia = (x: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(x);
  const ontem = new Date(agora.getTime() - 86_400_000);
  if (dia(d) === dia(agora)) return fmt({ hour: '2-digit', minute: '2-digit' });
  if (dia(d) === dia(ontem)) return 'ontem';
  if (min < 7 * 1440) return fmt({ weekday: 'short' }).replace('.', '');
  return fmt({ day: '2-digit', month: '2-digit' });
}

function Esqueleto() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-1 px-4 md:px-0">
      <span className="sr-only">Carregando conversas...</span>
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} aria-hidden="true" className="flex items-center gap-3 py-2">
          <div className="esqueleto size-12 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="esqueleto h-4 w-1/2 rounded-full" />
            <div className="esqueleto h-3 w-4/5 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface Props {
  /** Id da conversa aberta na coluna da direita (ou null). */
  aberta: string | null;
}

/**
 * Caixa de conversas: filtros, busca, rolagem infinita e tempo real (a conversa sobe para o topo com a nova prévia
 * e o selo atualiza sem recarregar). Arquivar e silenciar: menu (⋯) e, no celular, arrastar o item para a esquerda.
 */
export function ListaConversas({ aberta }: Props) {
  const [filtro, setFiltro] = useState<FiltroConversas>('todas');
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [itens, setItens] = useState<ItemConversa[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [falhou, setFalhou] = useState(false);
  const [menu, setMenu] = useState<string | null>(null);
  const geracao = useRef(0);
  const abertaRef = useRef(aberta);
  const filtroRef = useRef(filtro);
  const sentinela = useRef<HTMLLIElement>(null);

  useEffect(() => {
    abertaRef.current = aberta;
    filtroRef.current = filtro;
  }, [aberta, filtro]);

  useEffect(() => {
    const t = setTimeout(() => setTermo(busca), 300);
    return () => clearTimeout(t);
  }, [busca]);

  const carregar = useCallback(
    async (depoisDe: string | null) => {
      const minha = ++geracao.current;
      setCarregando(true);
      setFalhou(false);
      const r = await listarConversas(filtro, termo, depoisDe);
      if (minha !== geracao.current) return; // chegou um pedido mais novo
      if (!r) setFalhou(true);
      else {
        setItens((atuais) => (depoisDe ? [...atuais, ...r.dados.filter((n) => !atuais.some((a) => a.solicitacaoId === n.solicitacaoId))] : r.dados));
        setCursor(r.proximoCursor);
      }
      setCarregando(false);
    },
    [filtro, termo],
  );

  useEffect(() => {
    // Troca de filtro ou de busca recomeça a lista do topo.
    void carregar(null);
  }, [carregar]);

  // Rolagem infinita: quando o fim da lista aparece, busca a próxima página.
  useEffect(() => {
    const el = sentinela.current;
    if (!el || !cursor || carregando) return;
    const obs = new IntersectionObserver((e) => e[0]?.isIntersecting && void carregar(cursor), { rootMargin: '200px' });
    obs.observe(el);
    return () => obs.disconnect();
  }, [cursor, carregando, carregar, itens.length]);

  // Abrir a conversa marca como lida (a API zera o selo; aqui zera a lista e o total).
  useEffect(() => {
    if (!aberta) return;
    setItens((a) => a.map((i) => (i.solicitacaoId === aberta && i.naoLidas > 0 ? { ...i, naoLidas: 0 } : i)));
    void marcarConversaLida(aberta).then(atualizarTotal);
  }, [aberta]);

  // Tempo real.
  useEffect(
    () =>
      escutarAvisos((a: AvisoConversa) => {
        const aberto = abertaRef.current === a.solicitacaoId;
        setItens((atuais) => {
          const i = atuais.findIndex((x) => x.solicitacaoId === a.solicitacaoId);
          if (i < 0) return atuais;
          const atualizado: ItemConversa = {
            ...atuais[i],
            naoLidas: aberto ? 0 : a.naoLidas,
            ultimaMensagem: { previa: a.previa, autor: atuais[i].ultimaMensagem?.autor ?? 'ORGANIZADOR', data: new Date().toISOString() },
          };
          return [atualizado, ...atuais.filter((_, k) => k !== i)];
        });
        if (aberto) void marcarConversaLida(a.solicitacaoId).then(atualizarTotal);
        // Conversa que ainda não está na lista (nova, ou de outro filtro): recarrega o topo.
        setItens((atuais) => {
          if (!atuais.some((x) => x.solicitacaoId === a.solicitacaoId) && filtroRef.current !== 'arquivadas') void carregar(null);
          return atuais;
        });
      }),
    [carregar],
  );

  async function arquivar(item: ItemConversa, arquivar: boolean) {
    setMenu(null);
    const ok = await arquivarConversa(item.solicitacaoId, arquivar);
    if (!ok) return toast('Não foi possível alterar a conversa.', { tipo: 'erro' });
    // Sai da lista atual (Todas/Não lidas ao arquivar; Arquivadas ao desarquivar).
    setItens((a) => a.filter((i) => i.solicitacaoId !== item.solicitacaoId));
    atualizarTotal();
    toast(arquivar ? 'Conversa arquivada.' : 'Conversa desarquivada.', { acao: { rotulo: 'Desfazer', aoClicar: () => void arquivarConversa(item.solicitacaoId, !arquivar).then(() => carregar(null)) } });
  }

  async function silenciar(item: ItemConversa) {
    setMenu(null);
    const r = await silenciarConversa(item.solicitacaoId, !item.silenciada);
    if (!r.ok) return toast(r.erro ?? 'Não foi possível alterar.', { tipo: 'erro' });
    setItens((a) => a.map((i) => (i.solicitacaoId === item.solicitacaoId ? { ...i, silenciada: !item.silenciada } : i)));
    toast(item.silenciada ? 'Avisos desta conversa reativados.' : 'Conversa silenciada: você não recebe aviso de novas mensagens.');
  }

  const aoSoltar = (item: ItemConversa, info: PanInfo) => {
    if (info.offset.x < LIMITE_ARRASTE) void arquivar(item, !item.arquivada);
  };

  const vazio = !carregando && !falhou && itens.length === 0;
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-col gap-3 px-4 pt-4 md:px-0 md:pt-0">
        <h2 className="font-display text-2xl font-bold tracking-[-0.4px]" aria-hidden="true">Conversas</h2>
        <div className="relative">
          <label htmlFor="busca-conversas" className="sr-only">Buscar nas conversas</label>
          <Icone nome="busca" tamanho={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-combina-text-muted" />
          <input
            id="busca-conversas"
            type="search"
            placeholder="Buscar por nome ou evento"
            autoComplete="off"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className={`min-h-12 w-full rounded-full border-[1.5px] border-combina-border-focus bg-white pl-10 pr-4 text-base ${foco}`}
          />
        </div>
        <div role="group" aria-label="Filtrar conversas" className="flex gap-2">
          {FILTROS.map(([valor, rotulo]) => (
            <button
              key={valor}
              type="button"
              aria-pressed={filtro === valor}
              onClick={() => setFiltro(valor)}
              className={`sem-pilula min-h-11 rounded-full border px-4 text-sm font-bold ${foco} ${filtro === valor ? 'border-combina-dark bg-combina-dark text-white' : 'border-combina-border-focus bg-white text-combina-dark hover:bg-combina-background'}`}
            >
              {rotulo}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain">
        {carregando && itens.length === 0 ? <Esqueleto /> : null}
        {falhou ? (
          <div role="alert" className="mx-4 flex flex-col items-start gap-2 rounded-2xl bg-combina-danger-bg p-4 text-sm font-medium text-combina-danger-text md:mx-0">
            Não foi possível carregar as conversas.
            <button type="button" onClick={() => void carregar(null)} className={`sem-pilula min-h-11 rounded-full bg-white px-4 font-bold text-combina-dark ${foco}`}>Tentar de novo</button>
          </div>
        ) : null}
        {vazio ? (
          <div className="mx-4 flex flex-col items-center gap-3 rounded-2xl border-[1.5px] border-dashed border-combina-border-focus p-6 text-center md:mx-0">
            <IlustracaoVazio nome="mensagem" />
            <p className="max-w-xs text-[15px] leading-[22px] text-combina-text-subtle">
              {termo
                ? `Nada encontrado para “${termo}”.`
                : filtro === 'nao-lidas'
                  ? 'Tudo em dia: nenhuma conversa não lida.'
                  : filtro === 'arquivadas'
                    ? 'Nenhuma conversa arquivada.'
                    : 'Nenhuma conversa ainda. Peça um orçamento a um fornecedor para começar.'}
            </p>
            {filtro === 'todas' && !termo ? (
              <Link href="/organizador/marketplace" className="inline-flex min-h-11 items-center rounded-full bg-combina-primary px-5 text-sm font-bold text-combina-on-primary">Buscar fornecedores</Link>
            ) : null}
          </div>
        ) : null}
        <ul className="flex flex-col">
          {itens.map((item) => {
            const atual = item.solicitacaoId === aberta;
            return (
              <m.li key={item.solicitacaoId} layout="position" transition={{ type: 'spring', stiffness: 500, damping: 40 }} className="relative">
                <m.div
                  drag="x"
                  dragDirectionLock
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={{ left: 0.5, right: 0 }}
                  onDragEnd={(_, info) => aoSoltar(item, info)}
                  className={`relative flex items-center gap-1 bg-combina-background md:rounded-2xl ${atual ? 'md:bg-combina-surface md:shadow-card' : ''}`}
                >
                  <Link
                    href={`/conversas/${item.solicitacaoId}`}
                    aria-current={atual ? 'page' : undefined}
                    draggable={false}
                    className={`flex min-h-[4.5rem] min-w-0 flex-1 items-center gap-3 px-4 py-2 md:rounded-2xl ${foco} md:hover:bg-combina-surface`}
                  >
                    <Avatar nome={item.outraParte.nome} fotoUrl={item.outraParte.fotoUrl} tamanho="size-12" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <span className={`truncate ${item.naoLidas > 0 ? 'font-bold' : 'font-bold'}`}>{item.outraParte.nome}</span>
                          {item.outraParte.totalAvaliacoes !== undefined || item.outraParte.novoNoCombina !== undefined ? (
                            <SeloNota
                              media={item.outraParte.notaMedia}
                              total={item.outraParte.totalAvaliacoes}
                              novoNoCombina={item.outraParte.novoNoCombina}
                              modo="mini"
                              variante="padrao"
                            />
                          ) : null}
                        </span>
                        {item.ultimaMensagem ? <time dateTime={item.ultimaMensagem.data} className={`shrink-0 text-xs ${item.naoLidas > 0 ? 'font-bold text-combina-primary-dark' : 'text-combina-text-muted'}`}>{horaRelativa(item.ultimaMensagem.data)}</time> : null}
                      </span>
                      <span className="truncate text-xs text-combina-text-muted">{item.evento.nome}</span>
                      <span className="flex items-center gap-2">
                        <span className={`truncate text-sm ${item.naoLidas > 0 ? 'font-semibold text-combina-dark' : 'text-combina-text-muted'}`}>{item.ultimaMensagem?.previa ?? 'Sem mensagens ainda'}</span>
                        <span className="ml-auto flex shrink-0 items-center gap-1.5">
                          {item.silenciada ? <Icone nome="sinoMudo" tamanho={14} className="text-combina-text-muted" aria-label="Silenciada" /> : null}
                          {item.naoLidas > 0 ? (
                            <span className="anim-salto flex min-w-5 items-center justify-center rounded-full bg-combina-primary px-1.5 text-[11px] font-bold leading-5 text-combina-on-primary" aria-label={`${item.naoLidas} ${item.naoLidas === 1 ? 'mensagem não lida' : 'mensagens não lidas'}`}>
                              {item.naoLidas > 99 ? '99+' : item.naoLidas}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </span>
                  </Link>
                  <button
                    type="button"
                    aria-label={`Opções da conversa com ${item.outraParte.nome}`}
                    aria-haspopup="menu"
                    aria-expanded={menu === item.solicitacaoId}
                    onClick={() => setMenu(menu === item.solicitacaoId ? null : item.solicitacaoId)}
                    className={`sem-pilula flex size-11 shrink-0 items-center justify-center rounded-full text-combina-text-muted hover:bg-combina-surface ${foco}`}
                  >
                    <Icone nome="reticencias" tamanho={20} strokeWidth={3} />
                  </button>
                </m.div>
                {menu === item.solicitacaoId ? (
                  <div
                    role="menu"
                    onKeyDown={(e) => e.key === 'Escape' && setMenu(null)}
                    className="vidro-espesso vidro-pop absolute right-3 top-14 z-20 flex w-60 flex-col gap-1 border border-combina-border-base p-1"
                  >
                    <button type="button" role="menuitem" autoFocus onClick={() => void arquivar(item, !item.arquivada)} className={`sem-pilula flex min-h-11 items-center gap-2 rounded-xl px-3 text-left text-sm font-bold hover:bg-combina-background ${foco}`}>
                      <Icone nome="inbox" tamanho={16} /> {item.arquivada ? 'Desarquivar' : 'Arquivar'}
                    </button>
                    <button type="button" role="menuitem" onClick={() => void silenciar(item)} className={`sem-pilula flex min-h-11 items-center gap-2 rounded-xl px-3 text-left text-sm font-bold hover:bg-combina-background ${foco}`}>
                      <Icone nome={item.silenciada ? 'sino' : 'sinoMudo'} tamanho={16} /> {item.silenciada ? 'Reativar avisos' : 'Silenciar avisos'}
                    </button>
                  </div>
                ) : null}
              </m.li>
            );
          })}
          {cursor ? <li ref={sentinela} aria-hidden="true" className="h-10" /> : null}
        </ul>
        {carregando && itens.length > 0 ? <p role="status" className="py-3 text-center text-sm text-combina-text-muted">Carregando mais...</p> : null}
      </div>
    </div>
  );
}
