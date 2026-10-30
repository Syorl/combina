import Link from 'next/link';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600';

export const classeBotao = `inline-block rounded-md bg-indigo-700 px-4 py-2 text-center font-medium text-white hover:bg-indigo-800 ${foco}`;
export const classeBotaoSecundario = `inline-block rounded-md border border-slate-500 px-4 py-2 text-center font-medium text-slate-900 hover:bg-slate-100 ${foco}`;
export const classeLink = `text-indigo-700 underline ${foco}`;

export function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-slate-300 bg-white p-4">
      <h2 className="text-lg font-semibold text-slate-900">{titulo}</h2>
      {children}
    </section>
  );
}

export function Vazio({ children }: { children: React.ReactNode }) {
  return <p className="rounded-md border border-dashed border-slate-400 p-4 text-sm text-slate-700">{children}</p>;
}

const CORES: Record<string, string> = {
  verde: 'bg-green-100 text-green-900 border-green-300',
  amarelo: 'bg-amber-100 text-amber-900 border-amber-300',
  vermelho: 'bg-red-100 text-red-900 border-red-300',
  cinza: 'bg-slate-100 text-slate-800 border-slate-300',
  azul: 'bg-indigo-100 text-indigo-900 border-indigo-300',
};

export function Selo({ cor = 'cinza', children }: { cor?: keyof typeof CORES; children: React.ReactNode }) {
  return <span className={`inline-block rounded-full border px-2 py-0.5 text-xs font-medium ${CORES[cor]}`}>{children}</span>;
}

export function Dados({ itens }: { itens: Array<[string, React.ReactNode]> }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
      {itens.map(([rotulo, valor]) => (
        <div key={rotulo} className="contents">
          <dt className="font-medium text-slate-800">{rotulo}</dt>
          <dd className="break-words text-slate-900">{valor}</dd>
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
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-800">
      <span>{nota}</span>
      {cancelamentos !== undefined ? (
        <span className={cancelamentos > 0 ? 'text-red-800' : 'text-slate-700'}>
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
    <p role="status" className="rounded-md border border-slate-300 bg-white p-4 text-sm text-slate-700">
      Carregando...
    </p>
  );
}
