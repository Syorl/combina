import Link from 'next/link';
import { Icone, type NomeIcone } from './icones';
import { IlustracaoVazio } from './ilustracoes';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

const baseBotao = `inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 py-2 text-center font-bold transition-colors ${foco}`;
export const classeBotao = `${baseBotao} bg-combina-primary text-white hover:bg-combina-primary-hover`;
export const classeBotaoEscuro = `${baseBotao} bg-combina-dark text-white hover:bg-combina-dark-surface`;
export const classeBotaoSecundario = `${baseBotao} border-[1.5px] border-combina-border-focus bg-white text-combina-dark hover:bg-combina-background`;
export const classeLink = `font-semibold text-combina-primary-dark underline underline-offset-2 hover:text-combina-primary-hover ${foco}`;

/** Volta a um nível de cima no fim de uma tela de detalhe: botão claro com ícone e alvo de 44 px (não texto fino). */
export function LinkVoltar({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={`${classeBotaoSecundario} self-start`}>
      <Icone nome="setaEsquerda" tamanho={18} /> {children}
    </Link>
  );
}

/**
 * Cartão de conteúdo (mesma linguagem dos quadros da página inicial): raio grande, respiro generoso,
 * título com subtítulo opcional e uma ação à direita. `tom` dá fundo próprio ao quadro.
 */
const TONS_SECAO = {
  padrao: 'bg-combina-surface shadow-card',
  suave: 'bg-combina-surface-2 border border-combina-border-light',
  destaque: 'bg-combina-primary-light',
} as const;

export function Secao({
  titulo,
  descricao,
  acao,
  tom = 'padrao',
  children,
  id,
}: {
  titulo: string;
  descricao?: React.ReactNode;
  acao?: React.ReactNode;
  tom?: keyof typeof TONS_SECAO;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className={`scroll-mt-24 flex min-w-0 flex-col gap-4 rounded-[24px] p-5 md:rounded-[28px] md:p-7 ${TONS_SECAO[tom]}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-[19px] font-extrabold leading-6 tracking-[-0.3px] text-combina-dark md:text-[22px] md:leading-7 md:tracking-[-0.4px]">{titulo}</h2>
          {descricao ? <p className="max-w-prose text-sm leading-5 text-combina-text-muted">{descricao}</p> : null}
        </div>
        {acao}
      </div>
      {children}
    </section>
  );
}

/** Cartão de contador / indicador rápido: o número é o protagonista. */
export function CartaoNumero({
  rotulo,
  valor,
  detalhe,
  cor,
}: {
  rotulo: string;
  valor: string | number;
  detalhe?: string;
  cor?: keyof typeof CORES;
}) {
  return (
    <div className="flex flex-col justify-between gap-1.5 rounded-[20px] bg-combina-surface p-4 shadow-card md:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold text-combina-text-muted">{rotulo}</span>
        {cor ? <span className={`size-2.5 rounded-full ${CORES[cor]}`} aria-hidden="true" /> : null}
      </div>
      <span className="text-[26px] font-extrabold leading-8 tracking-[-0.6px] text-combina-dark tabular-nums md:text-[30px] md:leading-9">{valor}</span>
      {detalhe ? <span className="text-xs leading-4 text-combina-text-subtle">{detalhe}</span> : null}
    </div>
  );
}

/** Estado vazio: ilustração grande num fundo suave, a mensagem e, se houver, uma ação (o convite para começar). */
export function Vazio({ children, icone = 'inbox', acao }: { children: React.ReactNode; icone?: NomeIcone; acao?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[20px] bg-combina-background px-6 py-8 text-center md:py-10">
      <IlustracaoVazio nome={icone} className="size-28" />
      <p className="max-w-[44ch] text-[15px] leading-[23px] text-combina-text-subtle">{children}</p>
      {acao}
    </div>
  );
}

const CORES: Record<string, string> = {
  verde: 'bg-combina-success-bg text-combina-success-text',
  amarelo: 'bg-combina-warning-bg text-combina-warning-text',
  vermelho: 'bg-combina-danger-bg text-combina-danger-text',
  cinza: 'bg-combina-background text-combina-text-subtle',
  azul: 'bg-combina-info-bg text-combina-info-text',
  terracota: 'bg-combina-primary-light text-combina-primary-dark',
};

/** Chip de status (pílula) com ponto da mesma cor: o estado não depende só da cor do fundo. */
export function Selo({ cor = 'cinza', children }: { cor?: keyof typeof CORES; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold leading-4 ${CORES[cor]}`}>
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
      {children}
    </span>
  );
}

/** Pares rótulo/valor em linhas com fio fino: o valor tem mais peso que o rótulo. */
export function Dados({ itens }: { itens: Array<[string, React.ReactNode]> }) {
  return (
    <dl className="@container flex flex-col divide-y divide-combina-border-light">
      {itens.map(([rotulo, valor]) => (
        <div key={rotulo} className="grid gap-x-4 gap-y-0.5 py-2.5 first:pt-0 last:pb-0 @md:grid-cols-[minmax(9rem,32%)_1fr]">
          <dt className="text-sm text-combina-text-muted">{rotulo}</dt>
          <dd className="break-words text-[15px] font-semibold leading-[22px] text-combina-dark">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

const mesCurto = (iso: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', month: 'short' }).format(new Date(iso)).replace('.', '');
const diaDoMes = (iso: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit' }).format(new Date(iso));

/**
 * Linha de lista em cartão, toda clicável: bloco de data (ou ícone) à esquerda, título forte e detalhe,
 * valor e status à direita. Usada nas listas de eventos, contratações e pedidos.
 */
export function ItemLista({
  href,
  titulo,
  detalhe,
  data,
  icone = 'documento',
  valor,
  status,
  indice = 0,
}: {
  href: string;
  titulo: string;
  detalhe?: React.ReactNode;
  data?: string | null;
  icone?: NomeIcone;
  valor?: React.ReactNode;
  status?: React.ReactNode;
  indice?: number;
}) {
  return (
    <li className="anim-entrar" style={{ ['--i' as string]: indice }}>
      <Link
        href={href}
        className={`comprime group flex min-h-[76px] items-center gap-3 rounded-[20px] bg-combina-surface p-3.5 shadow-card transition-shadow hover:shadow-marca md:gap-4 md:p-4 ${foco}`}
      >
        {data ? (
          <span aria-hidden="true" className="flex size-14 shrink-0 flex-col items-center justify-center rounded-2xl bg-combina-primary-light text-combina-primary-dark">
            <span className="text-[20px] font-extrabold leading-6 tabular-nums">{diaDoMes(data)}</span>
            <span className="text-[11px] font-bold leading-3">{mesCurto(data)}</span>
          </span>
        ) : (
          <span aria-hidden="true" className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-combina-background text-combina-text-subtle">
            <Icone nome={icone} tamanho={22} />
          </span>
        )}
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-base font-extrabold leading-6 text-combina-dark group-hover:underline">{titulo}</span>
          {detalhe ? <span className="truncate text-sm leading-5 text-combina-text-muted">{detalhe}</span> : null}
          {/* No celular, valor e status descem para baixo do título: o nome nunca é espremido. */}
          {valor || status ? (
            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 sm:hidden">
              {status}
              {valor ? <span className="text-[15px] font-extrabold tabular-nums text-combina-dark">{valor}</span> : null}
            </span>
          ) : null}
        </span>
        {valor || status ? (
          <span className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
            {valor ? <span className="text-[15px] font-extrabold tabular-nums text-combina-dark">{valor}</span> : null}
            {status}
          </span>
        ) : null}
        <Icone nome="seta" tamanho={18} className="hidden shrink-0 text-combina-text-muted transition-transform group-hover:translate-x-0.5 sm:block" />
      </Link>
    </li>
  );
}

export function Paginacao({
  base,
  pagina,
  totalPaginas,
  params = {},
}: {
  base: string;
  pagina: number;
  totalPaginas: number;
  params?: Record<string, string | undefined>;
}) {
  if (totalPaginas <= 1) return null;
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
    q.set('pagina', String(p));
    return `${base}?${q.toString()}`;
  };
  const botao = 'inline-flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] border-combina-border-focus bg-combina-surface px-4 text-sm font-bold text-combina-dark hover:border-combina-dark';
  return (
    <nav aria-label="Paginação" className="flex items-center justify-between gap-3 text-sm">
      {pagina > 1 ? <Link href={href(pagina - 1)} className={botao}><Icone nome="setaEsquerda" tamanho={16} /> Anterior</Link> : <span />}
      <span className="text-combina-text-muted tabular-nums">Página {pagina} de {totalPaginas}</span>
      {pagina < totalPaginas ? <Link href={href(pagina + 1)} className={botao}>Próxima <Icone nome="seta" tamanho={16} /></Link> : <span />}
    </nav>
  );
}

/** Lê `?pagina=` garantindo inteiro ≥ 1. */
export function lerPagina(valor: string | undefined): number {
  const n = Number.parseInt(valor ?? '1', 10);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

export function Reputacao({
  notaMedia,
  totalAvaliacoes,
  cancelamentos,
}: {
  notaMedia: number | null | undefined;
  totalAvaliacoes: number | undefined;
  cancelamentos?: number;
}) {
  const nota =
    notaMedia === null || notaMedia === undefined
      ? 'Sem avaliações'
      : `★ ${notaMedia.toFixed(1).replace('.', ',')} (${totalAvaliacoes ?? 0} ${totalAvaliacoes === 1 ? 'avaliação' : 'avaliações'})`;
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-combina-dark">
      <span>{nota}</span>
      {cancelamentos !== undefined ? (
        <span className={cancelamentos > 0 ? 'text-combina-danger-text' : 'text-combina-text-muted'}>
          {cancelamentos === 0
            ? 'Nenhum cancelamento pelo fornecedor'
            : `${cancelamentos} ${cancelamentos === 1 ? 'cancelamento' : 'cancelamentos'} pelo fornecedor`}
        </span>
      ) : null}
    </p>
  );
}

/** Fallback de carregamento para listas dentro de `<Suspense>` (a página não usa `loading.tsx` para poder devolver 404 real). */
export function Carregando() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-3">
      <span className="sr-only">Carregando...</span>
      {[0, 1, 2].map((i) => (
        <div key={i} aria-hidden="true" className="esqueleto h-20 rounded-2xl" />
      ))}
    </div>
  );
}
