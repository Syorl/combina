import Link from 'next/link';
import { Icone, type NomeIcone } from './icones';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

const baseBotao = `inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 py-2 text-center font-bold transition-colors ${foco}`;
export const classeBotao = `${baseBotao} bg-combina-primary text-white hover:bg-combina-primary-hover`;
export const classeBotaoEscuro = `${baseBotao} bg-combina-dark text-white hover:bg-combina-dark-surface`;
export const classeBotaoSecundario = `${baseBotao} border-[1.5px] border-combina-border-focus bg-white text-combina-dark hover:bg-combina-background`;
export const classeLink = `font-semibold text-combina-primary-dark underline underline-offset-2 hover:text-combina-primary-hover ${foco}`;

/** Cartão de conteúdo: título e blocos internos. */
export function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-combina-surface p-5 shadow-card">
      <h2 className="text-xl font-extrabold tracking-[-0.3px] text-combina-dark">{titulo}</h2>
      {children}
    </section>
  );
}

/** Estado vazio: ícone, mensagem e, se houver, uma ação. */
export function Vazio({ children, icone = 'inbox', acao }: { children: React.ReactNode; icone?: NomeIcone; acao?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border-[1.5px] border-dashed border-combina-border-focus bg-white/60 p-6 text-center">
      <span className="flex size-12 items-center justify-center rounded-full bg-combina-background text-combina-text-muted">
        <Icone nome={icone} tamanho={22} />
      </span>
      <p className="max-w-prose text-[15px] leading-[22px] text-combina-text-subtle">{children}</p>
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

/** Chip de status (pílula). */
export function Selo({ cor = 'cinza', children }: { cor?: keyof typeof CORES; children: React.ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold leading-4 ${CORES[cor]}`}>{children}</span>;
}

export function Dados({ itens }: { itens: Array<[string, React.ReactNode]> }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
      {itens.map(([rotulo, valor]) => (
        <div key={rotulo} className="contents">
          <dt className="font-semibold text-combina-text-muted">{rotulo}</dt>
          <dd className="break-words text-combina-dark">{valor}</dd>
        </div>
      ))}
    </dl>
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
  return (
    <nav aria-label="Paginação" className="flex items-center justify-between text-sm">
      {pagina > 1 ? <Link href={href(pagina - 1)} className={classeLink}>← Anterior</Link> : <span />}
      <span>
        Página {pagina} de {totalPaginas}
      </span>
      {pagina < totalPaginas ? <Link href={href(pagina + 1)} className={classeLink}>Próxima →</Link> : <span />}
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
        <div key={i} aria-hidden="true" className="h-20 animate-pulse rounded-2xl bg-combina-border-light" />
      ))}
    </div>
  );
}
