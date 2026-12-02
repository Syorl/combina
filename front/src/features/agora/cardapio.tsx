'use client';

import { AnimatePresence, m } from 'motion/react';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useState, useTransition } from 'react';
import { CampoHora } from '@/components/ui/campo-hora';
import { CampoNumero } from '@/components/ui/campo-numero';
import { Folha } from '@/components/ui/folha';
import { Icone } from '@/components/ui/icones';
import { LogoFornecedor } from '@/components/ui/logo-fornecedor';
import { MOLA } from '@/components/ui/movimento';
import { Selecao } from '@/components/ui/selecao';
import { toast } from '@/components/ui/toasts';
import { formatarBRL, rotuloDistancia } from '@/lib/formatar';
import { vibrar } from '@/lib/vibrar';
import type { CardapioAgora, CategoriaAgora, ItemAgora, ModoAgora } from '@/types/agora-cliente';
import { criarPedido } from './actions';
import { CampoCupom } from '@/features/cupons/campo-cupom';
import { CartaoFidelidadeAgora } from '@/features/cupons/cartao-fidelidade';
import { AcaoPrincipalFixa } from '@/components/ui/acao-principal-fixa';
import { FolhaItem, type ItemCardapio } from '@/features/sacola/folha-item';
import { definirReserva, lerSacola, limparSacola, mudarItem, quantidadeDoItem, restaurarSacola, useSacola, type Sacola } from '@/features/sacola/sacola';
import { fechaAs, Nota, SelosAgora } from './pecas';
import { CATEGORIAS_AGORA, MODOS_AGORA } from './rotulos';

const centavos = (v: string | null | undefined) => Math.round(Number(v ?? 0) * 100);
const brl = (c: number) => formatarBRL((c / 100).toFixed(2));

/* ===== Avaliação do item (f8-07) ===== */
function SelosItem({ item }: { item: ItemAgora }) {
  const selos = item.selos ?? [];
  if (selos.length === 0) return null;
  return (
    <span className="flex flex-wrap gap-1">
      {selos.includes('MAIS_PEDIDO') ? <span className="rounded-full bg-combina-primary-light px-2 py-0.5 text-[11px] font-bold text-combina-primary-dark">🔥 Mais pedido</span> : null}
      {selos.includes('FAVORITO_GALERA') ? <span className="rounded-full bg-combina-warning-bg px-2 py-0.5 text-[11px] font-bold text-combina-warning-text">💛 Favorito da galera</span> : null}
    </span>
  );
}

function Comentarios({ item }: { item: ItemAgora }) {
  const [aberto, setAberto] = useState(false);
  const lista = item.comentarios ?? [];
  if (lista.length === 0) return null;
  return (
    <div className="col-span-full">
      <button type="button" aria-expanded={aberto} onClick={() => setAberto((a) => !a)} className="text-xs font-bold text-combina-primary-dark underline underline-offset-2">
        {aberto ? 'Esconder comentários' : `Ver ${lista.length} ${lista.length === 1 ? 'comentário' : 'comentários'}`}
      </button>
      <AnimatePresence initial={false}>
        {aberto ? (
          <m.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={MOLA} className="mt-2 flex flex-col gap-2 overflow-hidden">
            {lista.slice(0, 3).map((c, i) => (
              <li key={c.id ?? i} className="rounded-2xl bg-combina-background p-3 text-sm">
                <span className="flex items-center justify-between gap-2">
                  <span className="font-bold">{c.autor}</span>
                  <span aria-label={`${c.nota} de 5 estrelas`} className="text-xs text-combina-warning-text">
                    {'★'.repeat(c.nota)}
                    <span className="text-combina-border-focus">{'★'.repeat(5 - c.nota)}</span>
                  </span>
                </span>
                {c.comentario ? <p className="mt-1 text-combina-text-subtle">{c.comentario}</p> : null}
                {c.resposta ? <p className="mt-2 border-l-2 border-combina-primary pl-2 text-xs text-combina-text-muted">Resposta do fornecedor: {c.resposta}</p> : null}
              </li>
            ))}
          </m.ul>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/* ===== Itens ===== */
function Contador({ qtd, max, nome, aoMudar, aoAbrir }: { qtd: number; max: number; nome: string; aoMudar: (n: number) => void; aoAbrir: () => void }) {
  if (qtd === 0)
    return (
      <button type="button" onClick={aoAbrir} aria-haspopup="dialog" disabled={max <= 0} aria-label={`Adicionar ${nome}`} className="grid size-10 place-items-center rounded-full bg-combina-primary text-combina-on-primary shadow-marca transition-transform hover:scale-105 disabled:bg-combina-border-focus disabled:shadow-none">
        <Icone nome="mais" tamanho={18} />
      </button>
    );
  return (
    <m.div layout transition={MOLA} className="flex items-center gap-1 rounded-full bg-combina-dark p-1 text-white">
      <button type="button" onClick={() => aoMudar(qtd - 1)} aria-label={`Tirar um ${nome}`} className="grid size-8 place-items-center rounded-full text-lg font-bold hover:bg-white/10">
        −
      </button>
      <m.span key={qtd} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={MOLA} aria-live="polite" className="w-6 text-center text-sm font-bold tabular-nums">
        {qtd}
      </m.span>
      <button type="button" onClick={() => aoMudar(qtd + 1)} disabled={qtd >= max} aria-label={`Mais um ${nome}`} className="grid size-8 place-items-center rounded-full text-lg font-bold hover:bg-white/10 disabled:opacity-40">
        +
      </button>
    </m.div>
  );
}

function CartaoItem({ item, qtd, aoMudar, aoAbrir }: { item: ItemAgora; qtd: number; aoMudar: (n: number) => void; aoAbrir: () => void }) {
  const max = item.estoque ?? 99;
  return (
    <li className={`grid grid-cols-[1fr_auto] gap-3 rounded-[22px] bg-combina-surface p-3 shadow-card transition-shadow ${qtd > 0 ? 'ring-2 ring-combina-primary' : ''}`}>
      <div className="flex min-w-0 flex-col gap-1">
        <h4 className="text-[15px] font-bold leading-5">
          {/* O nome abre o item (foto, descrição, quantidade e observação) na folha. */}
          <button type="button" onClick={aoAbrir} aria-haspopup="dialog" className="sem-pilula text-left hover:underline">{item.nome}</button>
        </h4>
        {item.descricao ? <p className="line-clamp-2 text-[13px] leading-[18px] text-combina-text-muted">{item.descricao}</p> : null}
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          {item.notaMedia ? <Nota nota={item.notaMedia} total={item.totalAvaliacoes} /> : null}
          <SelosItem item={item} />
        </span>
        <span className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-1">
          <span className="text-base font-bold">{formatarBRL(item.preco)}</span>
          <span className="text-xs text-combina-text-muted">/ {item.unidade}</span>
          {item.estoque !== null && item.estoque <= 5 ? <span className="text-xs font-bold text-combina-warning-text">{item.estoque > 0 ? `Só ${item.estoque} hoje` : 'Esgotado'}</span> : null}
        </span>
      </div>
      <div className="relative">
        {item.fotoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- rota própria da API (imagem já re-encodada)
          <img src={item.fotoUrl} alt="" loading="lazy" className="size-[104px] rounded-2xl object-cover" />
        ) : (
          <span aria-hidden="true" className="grid size-[104px] place-items-center rounded-2xl bg-combina-primary-light text-4xl">
            {CATEGORIAS_AGORA[item.categoria]?.emoji ?? '✨'}
          </span>
        )}
        <span className="absolute -bottom-2 -right-2">
          <Contador qtd={qtd} max={max} nome={item.nome} aoMudar={aoMudar} aoAbrir={aoAbrir} />
        </span>
      </div>
      <Comentarios item={item} />
    </li>
  );
}

function CartaoReserva({ item, qtd, horario, aoEscolher }: { item: ItemAgora; qtd: number; horario?: string; aoEscolher: (h: string | undefined, pessoas: number) => void }) {
  const [pessoas, setPessoas] = useState(qtd || 2);
  const horarios = item.horarios ?? [];
  return (
    <li className={`flex flex-col gap-3 rounded-[22px] bg-combina-surface p-4 shadow-card ${qtd > 0 ? 'ring-2 ring-combina-primary' : ''}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="text-[15px] font-bold">{item.nome}</h4>
          {item.descricao ? <p className="text-[13px] text-combina-text-muted">{item.descricao}</p> : null}
          <p className="mt-1 text-sm">
            <span className="font-bold">{formatarBRL(item.preco)}</span> <span className="text-xs text-combina-text-muted">/ {item.unidade}</span>
          </p>
        </div>
        <span aria-hidden="true" className="text-3xl">
          🍻
        </span>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-sm font-bold text-combina-text-subtle">Pessoas</span>
        <CampoNumero aria-label="Pessoas na mesa" min={1} max={50} value={pessoas} onChange={(v) => setPessoas(Math.max(1, Number(v) || 1))} className="w-36" />
      </div>
      <div role="group" aria-label="Horários com vaga" className="flex flex-wrap gap-2">
        {horarios.length === 0 ? <p className="text-sm text-combina-text-muted">Sem horários hoje.</p> : null}
        {horarios.map((h) => {
          const escolhido = qtd > 0 && horario === h.horario;
          const cabe = h.vagas >= pessoas;
          return (
            <button
              key={h.horario}
              type="button"
              aria-pressed={escolhido}
              disabled={!cabe}
              onClick={() => aoEscolher(escolhido ? undefined : h.horario, pessoas)}
              className={`flex min-h-12 min-w-[76px] flex-col items-center justify-center rounded-2xl border-[1.5px] px-3 py-1 transition-colors disabled:opacity-40 ${escolhido ? 'border-combina-primary bg-combina-primary text-combina-on-primary' : 'border-combina-border-base hover:border-combina-primary'}`}
            >
              <span className="text-sm font-bold tabular-nums">{h.horario}</span>
              <span className={`text-[11px] font-semibold ${escolhido ? 'text-white/85' : 'text-combina-text-muted'}`}>{h.vagas} {h.vagas === 1 ? 'vaga' : 'vagas'}</span>
            </button>
          );
        })}
      </div>
    </li>
  );
}

/* ===== Página do cardápio ===== */
export interface PreferenciasCardapio {
  pessoas?: number;
  horario?: string;
  modo?: ModoAgora;
  bairroId?: string;
}

export function Cardapio({ dados, pref }: { dados: CardapioAgora; pref: PreferenciasCardapio }) {
  const f = dados.fornecedor;
  const router = useRouter();
  const sacola = useSacola();
  const [ordem, setOrdem] = useState<'cardapio' | 'avaliados'>('cardapio');
  const [aberto, setAberto] = useState(false);
  const [itemAberto, setItemAberto] = useState<ItemCardapio | null>(null);
  const grupo = useId();
  const dono = { id: f.id, nome: f.nomeComercial, href: `/agora/fornecedores/${f.id}` };
  const daqui = sacola.fornecedor?.id === f.id;

  // Vindo do "Continuar o pedido" da sacola (?finalizar=1): já abre a revisão.
  // Lê a sacola do armazenamento (na hidratação o hook ainda devolve a sacola vazia do servidor).
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('finalizar') !== '1') return;
    const t = setTimeout(() => {
      if (lerSacola().fornecedor?.id === f.id) setAberto(true);
    }, 0);
    return () => clearTimeout(t);
  }, [f.id]);

  const porCategoria = useMemo(() => {
    const mapa = new Map<CategoriaAgora, ItemAgora[]>();
    for (const item of dados.itens) {
      const lista = mapa.get(item.categoria) ?? [];
      lista.push(item);
      mapa.set(item.categoria, lista);
    }
    if (ordem === 'avaliados') for (const l of mapa.values()) l.sort((a, b) => (b.notaMedia ?? 0) - (a.notaMedia ?? 0) || (b.totalAvaliacoes ?? 0) - (a.totalAvaliacoes ?? 0));
    return [...mapa.entries()];
  }, [dados.itens, ordem]);

  // Uma linha por item do cardápio (somando as linhas da sacola com observações diferentes); itens que saíram do cardápio ficam de fora.
  const linhas = dados.itens
    .map((i) => ({ item: i, qtd: quantidadeDoItem(sacola, f.id, i.id), observacao: daqui ? sacola.itens.filter((x) => x.id === i.id && x.observacao).map((x) => `${x.quantidade}× ${x.observacao}`).join('; ') : '' }))
    .filter((l) => l.qtd > 0);
  const qtdTotal = linhas.reduce((s, l) => s + (l.item.tipo === 'RESERVA' ? 1 : l.qtd), 0);
  const subtotal = linhas.reduce((s, l) => s + centavos(l.item.preco) * l.qtd, 0);
  const temReserva = linhas.some((l) => l.item.tipo === 'RESERVA');

  /** Troca de fornecedor esvazia a sacola anterior: avisa com "Desfazer". */
  const avisarTroca = ({ anterior, trocouFornecedor }: { anterior: Sacola; trocouFornecedor: boolean }) => {
    if (trocouFornecedor) toast(`Sacola nova com ${f.nomeComercial}.`, { tipo: 'info', acao: { rotulo: 'Desfazer', aoClicar: () => restaurarSacola(anterior) } });
  };
  const paraSacola = (i: ItemAgora) => ({ id: i.id, nome: i.nome, preco: Number(i.preco), fotoUrl: i.fotoUrl });
  const definir = (item: ItemAgora, qtdNova: number, qtdAtual: number) => {
    vibrar(5);
    avisarTroca(mudarItem(dono, paraSacola(item), qtdNova > qtdAtual ? 1 : -1));
  };
  const abrirItem = (i: ItemAgora) =>
    setItemAberto({ id: i.id, nome: i.nome, descricao: i.descricao, preco: Number(i.preco), fotoUrl: i.fotoUrl, detalhe: `por ${i.unidade}`, max: i.estoque ?? 99 });

  return (
    <>
      <header className="relative -mx-4 -mt-5 md:mx-0 md:mt-0">
        <div className="relative h-44 overflow-clip md:h-56 md:rounded-[28px]">
          {f.capaUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- rota própria da API
            <img src={f.capaUrl} alt="" className="capa-paralaxe size-full object-cover" />
          ) : (
            <div aria-hidden="true" className="agora-capa size-full" />
          )}
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
        </div>
        <div className="relative mx-4 -mt-12 flex flex-col gap-3 rounded-[24px] bg-combina-surface p-4 shadow-hover md:mx-6 md:-mt-14 md:flex-row md:items-center md:p-5">
          <span className="-mt-12 w-fit md:mt-0">
            <span className="block w-fit rounded-[18px] border-4 border-combina-surface bg-combina-surface shadow-card">
              <LogoFornecedor logoUrl={f.logoUrl} categoria={f.categoria} tamanho="size-20" />
            </span>
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <h1 data-titulo-pagina className="font-display text-[26px] font-bold leading-8 tracking-[-0.6px] md:text-[32px] md:leading-10">{f.nomeComercial}</h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-combina-text-muted">
              <Nota nota={f.notaMedia} total={f.totalAvaliacoes} />
              {f.tempoPreparoMin ? <span>⏱ {f.tempoPreparoMin}–{f.tempoPreparoMin + 10} min</span> : null}
              {f.entrega ? <span>{Number(f.taxaEntrega) === 0 ? 'Entrega grátis' : `Entrega ${formatarBRL(f.taxaEntrega)}`}</span> : <span>Só retirada</span>}
              {f.distanciaKm !== null && f.distanciaKm !== undefined ? <span>{rotuloDistancia(f.distanciaKm)}</span> : null}
              {f.pedidoMinimo ? <span>Pedido mínimo {formatarBRL(f.pedidoMinimo)}</span> : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {f.aberto === false ? (
                <span className="rounded-full bg-combina-danger-bg px-2.5 py-0.5 text-xs font-bold text-combina-danger-text">Fechado agora</span>
              ) : (
                <span className="rounded-full bg-combina-success-bg px-2.5 py-0.5 text-xs font-bold text-combina-success-text">Aberto · fecha às {fechaAs(f.fechaEm)}</span>
              )}
              <SelosAgora selos={f.selos} />
            </div>
          </div>
        </div>
      </header>

      <CartaoFidelidadeAgora perfilFornecedorId={f.id} />

      <div className="flex flex-col gap-6 md:grid md:grid-cols-[1fr_340px] md:items-start md:gap-8">
        <div className="flex min-w-0 flex-col gap-6">
          <div className="vidro-regular vidro-barra sticky top-[60px] z-10 -mx-4 flex flex-col gap-2 px-4 py-2 md:mx-0 md:rounded-full md:px-2">
            <nav aria-label="Seções do cardápio" className="carrossel gap-1.5">
              {porCategoria.map(([c]) => (
                <a key={c} href={`#secao-${c}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-bold text-combina-text-subtle hover:bg-combina-primary-light hover:text-combina-primary-dark">
                  <span aria-hidden="true">{CATEGORIAS_AGORA[c].emoji}</span>
                  {CATEGORIAS_AGORA[c].rotulo}
                </a>
              ))}
            </nav>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold">Cardápio de hoje</h2>
            <div role="radiogroup" aria-label="Ordenar" className="flex rounded-full bg-combina-background p-1 text-[13px]">
              {(['cardapio', 'avaliados'] as const).map((o) => (
                <button key={o} type="button" role="radio" aria-checked={ordem === o} onClick={() => setOrdem(o)} className={`relative min-h-9 whitespace-nowrap rounded-full px-3 font-bold ${ordem === o ? 'text-combina-dark' : 'text-combina-text-muted'}`}>
                  {ordem === o ? <m.span layoutId={`ordem-${grupo}`} transition={MOLA} className="absolute inset-0 rounded-full bg-combina-surface shadow-card" /> : null}
                  <span className="relative">{o === 'cardapio' ? 'Cardápio' : 'Mais bem avaliados'}</span>
                </button>
              ))}
            </div>
          </div>
          {porCategoria.length === 0 ? <p className="rounded-[22px] bg-combina-surface p-6 text-center text-combina-text-muted">Nada no cardápio de hoje ainda.</p> : null}
          {porCategoria.map(([c, itens]) => (
            <section key={c} id={`secao-${c}`} aria-labelledby={`t-${c}`} className="flex scroll-mt-36 flex-col gap-3">
              <h3 id={`t-${c}`} className="font-display flex items-center gap-2 text-[17px] font-bold">
                <span aria-hidden="true">{CATEGORIAS_AGORA[c].emoji}</span>
                {CATEGORIAS_AGORA[c].rotulo}
              </h3>
              <m.ul layout className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-2">
                {itens.map((item) =>
                  item.tipo === 'RESERVA' ? (
                    <CartaoReserva
                      key={item.id}
                      item={item}
                      qtd={quantidadeDoItem(sacola, f.id, item.id)}
                      horario={daqui ? sacola.horarioReserva : undefined}
                      aoEscolher={(h, pessoas) => avisarTroca(definirReserva(dono, paraSacola(item), h, pessoas))}
                    />
                  ) : (
                    <CartaoItem key={item.id} item={item} qtd={quantidadeDoItem(sacola, f.id, item.id)} aoMudar={(n) => definir(item, n, quantidadeDoItem(sacola, f.id, item.id))} aoAbrir={() => abrirItem(item)} />
                  ),
                )}
              </m.ul>
            </section>
          ))}
        </div>

        {/* Computador: resumo fixo ao lado. */}
        <aside aria-label="Sua sacola" className="sticky top-24 hidden flex-col gap-4 rounded-[24px] bg-combina-surface p-5 shadow-card md:flex">
          <h2 className="font-display text-lg font-bold">Sua sacola</h2>
          {linhas.length === 0 ? (
            <p className="text-sm text-combina-text-muted">Toque no + de um item para começar.</p>
          ) : (
            <>
              <ResumoLinhas linhas={linhas} />
              <button type="button" onClick={() => setAberto(true)} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-combina-primary px-5 font-bold text-combina-on-primary hover:bg-combina-primary-hover">
                Revisar e pedir · {brl(subtotal)}
              </button>
            </>
          )}
        </aside>
      </div>

      {/* Celular: ação principal fixa embaixo, no alcance do polegar (a barra global da sacola some enquanto ela está na tela). */}
      {linhas.length > 0 ? (
        <div className="md:hidden">
          <AcaoPrincipalFixa>
            <button type="button" onClick={() => setAberto(true)} aria-haspopup="dialog" className="inline-flex min-h-14 items-center justify-center gap-2 rounded-full bg-combina-primary px-5 font-bold text-combina-on-primary shadow-marca hover:bg-combina-primary-hover">
              <m.span key={qtdTotal} initial={{ scale: 1.35 }} animate={{ scale: 1 }} transition={MOLA} className="grid size-7 place-items-center rounded-full bg-white/20 text-sm tabular-nums">
                {qtdTotal}
              </m.span>
              Revisar e pedir · {brl(subtotal)}
            </button>
          </AcaoPrincipalFixa>
        </div>
      ) : null}

      <FolhaItem item={itemAberto} fornecedor={dono} aoFechar={() => setItemAberto(null)} aoAdicionar={() => vibrar(5)} />

      <Folha aberta={aberto} aoFechar={() => setAberto(false)} titulo="Finalizar pedido">
        <Checkout
          dados={dados}
          linhas={linhas}
          subtotal={subtotal}
          temReserva={temReserva}
          horarioReserva={daqui ? sacola.horarioReserva : undefined}
          pref={pref}
          aoPedir={(id) => {
            limparSacola();
            router.push(`/agora/pedidos/${id}`);
          }}
        />
      </Folha>
    </>
  );
}

function ResumoLinhas({ linhas }: { linhas: Array<{ item: ItemAgora; qtd: number }> }) {
  return (
    <ul className="flex flex-col gap-2 text-sm">
      {linhas.map(({ item, qtd }) => (
        <li key={item.id} className="flex items-baseline justify-between gap-3">
          <span className="min-w-0">
            <span className="font-bold tabular-nums">{qtd}×</span> {item.nome}
            {item.tipo === 'RESERVA' ? <span className="text-combina-text-muted"> (pessoas)</span> : null}
          </span>
          <span className="shrink-0 font-semibold tabular-nums">{brl(centavos(item.preco) * qtd)}</span>
        </li>
      ))}
    </ul>
  );
}

function Checkout({
  dados,
  linhas,
  subtotal,
  temReserva,
  horarioReserva,
  pref,
  aoPedir,
}: {
  dados: CardapioAgora;
  linhas: Array<{ item: ItemAgora; qtd: number; observacao?: string }>;
  subtotal: number;
  temReserva: boolean;
  horarioReserva?: string;
  pref: PreferenciasCardapio;
  aoPedir: (id: string) => void;
}) {
  const f = dados.fornecedor;
  const modosPossiveis: ModoAgora[] = temReserva ? ['RESERVA'] : [...(f.entrega ? (['ENTREGA'] as const) : []), ...(f.retirada ? (['RETIRADA'] as const) : [])];
  const [modo, setModo] = useState<ModoAgora>(pref.modo && modosPossiveis.includes(pref.modo) ? pref.modo : (modosPossiveis[0] ?? 'RETIRADA'));
  const [endereco, setEndereco] = useState('');
  const [horario, setHorario] = useState(horarioReserva ?? pref.horario ?? '');
  const [pessoas, setPessoas] = useState<string>(pref.pessoas ? String(pref.pessoas) : '');
  const [observacao, setObservacao] = useState('');
  const [cupom, setCupom] = useState<{ codigo: string; desconto: string } | null>(null);
  const [pendente, iniciar] = useTransition();
  const modoEfetivo = temReserva ? 'RESERVA' : modo;
  const taxa = modoEfetivo === 'ENTREGA' ? centavos(f.taxaEntrega) : 0;
  const desconto = cupom ? centavos(cupom.desconto) : 0;
  const faltaMinimo = f.pedidoMinimo ? centavos(f.pedidoMinimo) - subtotal : 0;

  const enviar = () => {
    if (modoEfetivo === 'ENTREGA' && endereco.trim().length < 5) {
      toast('Informe o endereço de entrega.', { tipo: 'erro' });
      return;
    }
    let iso: string | undefined;
    const h = temReserva ? horarioReserva : horario;
    if (h && /^\d{2}:\d{2}$/.test(h)) {
      const [hh, mm] = h.split(':').map(Number);
      const d = new Date();
      d.setHours(hh, mm, 0, 0);
      if (d.getTime() < Date.now() - 60_000) d.setDate(d.getDate() + 1);
      iso = d.toISOString();
    }
    iniciar(async () => {
      const r = await criarPedido({
        perfilFornecedorId: f.id,
        itens: linhas.map((l) => ({ itemId: l.item.id, quantidade: l.qtd, ...(l.observacao ? { observacao: l.observacao } : {}) })),
        modo: modoEfetivo,
        endereco: modoEfetivo === 'ENTREGA' ? endereco : undefined,
        bairroId: pref.bairroId,
        horario: iso,
        pessoas: temReserva ? linhas.find((l) => l.item.tipo === 'RESERVA')?.qtd : pessoas ? Number(pessoas) : undefined,
        observacao,
        codigoCupom: cupom?.codigo,
      });
      if (!r.ok) {
        toast(r.erro, { tipo: 'erro' });
        return;
      }
      vibrar(15);
      aoPedir(r.dados.id);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <LogoFornecedor logoUrl={f.logoUrl} categoria={f.categoria} tamanho="size-10" />
        <span className="font-bold">{f.nomeComercial}</span>
      </div>
      <ResumoLinhas linhas={linhas} />
      {!temReserva && modosPossiveis.length > 1 ? (
        <Selecao id="checkout-modo" rotulo="Como você quer receber" value={modo} segmentado opcoes={modosPossiveis.map((mo) => [mo, MODOS_AGORA[mo], mo === 'ENTREGA' ? 'caixa' : 'loja'] as const)} aoMudar={(v) => setModo(v as ModoAgora)} />
      ) : (
        <p className="text-sm font-semibold text-combina-text-subtle">{temReserva ? `Reserva de mesa às ${horarioReserva ?? '—'}` : MODOS_AGORA[modoEfetivo]}</p>
      )}
      {modoEfetivo === 'ENTREGA' ? (
        <label className="flex flex-col gap-1.5 text-sm font-bold">
          Endereço de entrega
          <input value={endereco} onChange={(e) => setEndereco(e.target.value)} maxLength={200} autoComplete="street-address" placeholder="Rua, número e complemento" className="rounded-2xl border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base font-normal" />
        </label>
      ) : null}
      {!temReserva ? (
        <div className="grid grid-cols-2 gap-3">
          <CampoHora id="checkout-horario" rotulo="Para quando" ajuda="Vazio = o quanto antes" value={horario} onChange={setHorario} limpavel />
          <CampoNumero id="checkout-pessoas" rotulo="Pessoas" min={1} max={500} value={pessoas} onChange={setPessoas} />
        </div>
      ) : null}
      <label className="flex flex-col gap-1.5 text-sm font-bold">
        Observação <span className="font-normal text-combina-text-muted">(opcional)</span>
        <textarea value={observacao} onChange={(e) => setObservacao(e.target.value)} maxLength={300} rows={2} placeholder="Ex.: sem cebola, tocar o interfone" className="rounded-2xl border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base font-normal" />
      </label>
      <CampoCupom contexto="AGORA" perfilFornecedorId={f.id} subtotal={(subtotal / 100).toFixed(2)} aoMudar={setCupom} />
      <dl className="flex flex-col gap-1 border-t border-combina-border-light pt-3 text-sm">
        <div className="flex justify-between">
          <dt className="text-combina-text-muted">Itens</dt>
          <dd className="tabular-nums">{brl(subtotal)}</dd>
        </div>
        {modoEfetivo === 'ENTREGA' ? (
          <div className="flex justify-between">
            <dt className="text-combina-text-muted">Taxa de entrega</dt>
            <dd className="tabular-nums">{taxa === 0 ? 'Grátis' : brl(taxa)}</dd>
          </div>
        ) : null}
        {desconto > 0 ? (
          <div className="flex justify-between font-semibold text-combina-success-text">
            <dt>Cupom {cupom?.codigo}</dt>
            <dd className="tabular-nums">−{brl(desconto)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between text-lg font-bold">
          <dt>Total</dt>
          <dd className="tabular-nums">{brl(subtotal + taxa - desconto)}</dd>
        </div>
        <p className="text-xs text-combina-text-muted">Pagamento simulado, combinado na entrega. O total final é conferido pelo Combina ao pedir.</p>
      </dl>
      {faltaMinimo > 0 ? <p className="rounded-2xl bg-combina-warning-bg p-3 text-sm font-semibold text-combina-warning-text">Faltam {brl(faltaMinimo)} para o pedido mínimo.</p> : null}
      <button type="button" onClick={enviar} disabled={pendente || faltaMinimo > 0} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-combina-primary px-5 font-bold text-combina-on-primary hover:bg-combina-primary-hover disabled:opacity-50">
        {pendente ? <span aria-hidden="true" className="spinner size-4 rounded-full border-2 border-white/40 border-t-white" /> : null}
        Fazer pedido · {brl(subtotal + taxa - desconto)}
      </button>
    </div>
  );
}
