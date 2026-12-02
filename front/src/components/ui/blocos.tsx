import Link from 'next/link';
import { Icone, type NomeIcone } from './icones';
import { IlustracaoVazio } from './ilustracoes';
import { Ingresso } from './ingresso';
import { SeloNota } from './selo-nota';

export { Ingresso, SeloNota };

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

const baseBotao = `inline-flex min-h-12 items-center justify-center gap-2 rounded-[12px] px-5 py-2.5 text-center text-[15px] font-semibold transition-colors ${foco}`;
export const classeBotao = `${baseBotao} bg-combina-primary text-combina-on-primary hover:bg-combina-primary-hover`;
export const classeBotaoEscuro = `${baseBotao} bg-combina-dark text-white hover:bg-combina-dark-surface`;
export const classeBotaoSecundario = `${baseBotao} border border-combina-border-focus bg-combina-surface text-combina-dark hover:border-combina-primary hover:bg-combina-background`;
export const classeBotaoFantasma = `${baseBotao} bg-transparent text-combina-dark hover:bg-combina-primary-light hover:text-combina-primary-dark`;
export const classeBotaoPerigo = `${baseBotao} border border-combina-danger-text/35 bg-combina-surface text-combina-danger-text hover:bg-combina-danger-bg`;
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
 * Cartão de conteúdo: superfície calma com borda de 1 px (sem sombra cinza difusa), raio 18 px,
 * título em Bricolage e ação opcional à direita.
 */
const TONS_SECAO = {
  padrao: 'bg-combina-surface border border-combina-border-base',
  suave: 'bg-combina-surface-2 border border-combina-border-light',
  destaque: 'bg-combina-primary-light border border-combina-primary/20',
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
    <section id={id} className={`scroll-mt-24 flex min-w-0 flex-col gap-4 rounded-[18px] p-5 md:p-6 ${TONS_SECAO[tom]}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="font-display text-[20px] font-bold leading-7 tracking-[-0.02em] text-combina-dark md:text-[22px]">{titulo}</h2>
          {descricao ? <p className="max-w-prose text-sm leading-5 text-combina-text-muted">{descricao}</p> : null}
        </div>
        {acao}
      </div>
      {children}
    </section>
  );
}

/** Cartão de contador / indicador rápido: superfície com borda lilás e número em Bricolage. */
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
    <div className="flex flex-col justify-between gap-1.5 rounded-[18px] border border-combina-border-base bg-combina-surface p-4 md:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-combina-text-muted">{rotulo}</span>
        {cor ? <span className={`size-2.5 rounded-full ${CORES[cor]}`} aria-hidden="true" /> : null}
      </div>
      <span className="font-display text-[28px] font-bold leading-9 tracking-[-0.02em] text-combina-dark tabular-nums md:text-[32px]">{valor}</span>
      {detalhe ? <span className="text-xs leading-4 text-combina-text-muted">{detalhe}</span> : null}
    </div>
  );
}

/** Estado vazio: ilustração em duas cores da paleta, mensagem clara e ação opcional. */
export function Vazio({ children, icone = 'inbox', acao }: { children: React.ReactNode; icone?: NomeIcone; acao?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3.5 rounded-[18px] border border-dashed border-combina-border-focus bg-combina-surface/65 px-6 py-8 text-center md:py-10">
      <IlustracaoVazio nome={icone} className="size-24" />
      <p className="max-w-[44ch] text-base leading-relaxed text-combina-text-subtle">{children}</p>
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
  festa: 'bg-combina-primary-light text-combina-primary-dark',
  serpentina: 'bg-combina-serpentina text-[#22163A]',
};

/** Badge / selo de status em pílula com ponto indicador: o estado não depende só da cor do fundo. */
export function Selo({ cor = 'cinza', children }: { cor?: keyof typeof CORES; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold leading-4 ${CORES[cor]}`}>
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
      {children}
    </span>
  );
}

/** Chip selecionável ou de filtro, sempre em pílula. */
export function Chip({
  ativo = false,
  icone,
  children,
  className = '',
  ...props
}: {
  ativo?: boolean;
  icone?: NomeIcone;
  children: React.ReactNode;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-pressed={ativo}
      className={`inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
        ativo
          ? 'border-combina-primary bg-combina-primary text-combina-on-primary'
          : 'border-combina-border-base bg-combina-surface text-combina-dark hover:border-combina-primary hover:text-combina-primary-dark'
      } ${foco} ${className}`}
      {...props}
    >
      {icone ? <Icone nome={icone} tamanho={15} /> : null}
      {children}
    </button>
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

/**
 * Linha de lista em cartão: quando traz data (eventos, pedidos, contratações), renderiza o elemento-assinatura
 * `Ingresso` com canhoto e picote; sem data, usa o cartão clicável calmo com borda de 1 px.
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
  confirmado = false,
}: {
  href: string;
  titulo: React.ReactNode;
  detalhe?: React.ReactNode;
  data?: string | null;
  icone?: NomeIcone;
  valor?: React.ReactNode;
  status?: React.ReactNode;
  indice?: number;
  confirmado?: boolean;
}) {
  if (data) {
    return (
      <li className="anim-entrar" style={{ ['--i' as string]: indice }}>
        <Ingresso
          href={href}
          data={data}
          icone={icone}
          titulo={titulo}
          detalhe={detalhe}
          valor={valor}
          status={status}
          confirmado={confirmado}
        />
      </li>
    );
  }

  return (
    <li className="anim-entrar" style={{ ['--i' as string]: indice }}>
      <Link
        href={href}
        className={`cartao-clicavel comprime group flex min-h-[76px] items-center gap-3 p-3.5 md:gap-4 md:p-4 ${foco}`}
      >
        <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-[12px] bg-combina-primary-light text-combina-primary-dark">
          <Icone nome={icone} tamanho={20} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate font-display text-base font-bold leading-6 text-combina-dark group-hover:underline">{titulo}</span>
          {detalhe ? <span className="truncate text-sm leading-5 text-combina-text-muted">{detalhe}</span> : null}
          {valor || status ? (
            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 sm:hidden">
              {status}
              {valor ? <span className="font-display text-[15px] font-semibold tabular-nums text-combina-dark">{valor}</span> : null}
            </span>
          ) : null}
        </span>
        {valor || status ? (
          <span className="hidden shrink-0 flex-col items-end gap-1 sm:flex">
            {valor ? <span className="font-display text-[15px] font-semibold tabular-nums text-combina-dark">{valor}</span> : null}
            {status}
          </span>
        ) : null}
        <Icone nome="chevronDireita" tamanho={18} className="hidden shrink-0 text-combina-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-combina-primary sm:block" />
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
  const botao = `inline-flex min-h-11 items-center gap-1.5 rounded-[12px] border border-combina-border-focus bg-combina-surface px-4 text-sm font-semibold text-combina-dark hover:border-combina-primary hover:text-combina-primary-dark ${foco}`;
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
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-combina-dark">
      <SeloNota nota={notaMedia} total={totalAvaliacoes} variante="conta" rotuloSemNota="Sem avaliações" />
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

/** Fallback de carregamento (skeleton tingido de lilás) para listas dentro de `<Suspense>`. */
export function Carregando() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-3">
      <span className="sr-only">Carregando...</span>
      {[0, 1, 2].map((i) => (
        <div key={i} aria-hidden="true" className="esqueleto h-24 rounded-[18px] border border-combina-border-light" />
      ))}
    </div>
  );
}
