import Link from 'next/link';

/** Rodapé com os links legais e o aviso de projeto acadêmico. Usado nas páginas públicas. */
export function RodapeLegal() {
  return (
    <footer className="border-t border-combina-border-base bg-combina-surface">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-6 text-sm text-combina-text-muted md:px-8">
        <span>Combina: projeto acadêmico. Pagamentos simulados, nenhum valor real é cobrado.</span>
        <nav aria-label="Informações legais" className="flex flex-wrap gap-x-6 gap-y-3">
          <Link href="/termos" className="inline-flex min-h-11 items-center px-1.5 font-semibold text-combina-dark underline underline-offset-2">Termos de uso</Link>
          <Link href="/privacidade" className="inline-flex min-h-11 items-center px-1.5 font-semibold text-combina-dark underline underline-offset-2">Política de privacidade</Link>
        </nav>
      </div>
    </footer>
  );
}
