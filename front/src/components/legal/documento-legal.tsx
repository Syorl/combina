import Link from 'next/link';
import { Logo } from '@/components/ui/icones';
import { RodapeLegal } from './rodape-legal';
import { VERSAO_LEGAL, VIGENCIA_LEGAL } from '@/lib/legal';

export interface SecaoLegal {
  id: string;
  titulo: string;
  corpo: React.ReactNode;
}

/**
 * Casca dos documentos legais (termos e privacidade): sumário lateral com âncoras, vigência e versão.
 * Página pública e estática: não lê sessão nem cookie.
 */
export function DocumentoLegal({ titulo, resumo, secoes, outro }: { titulo: string; resumo: string; secoes: SecaoLegal[]; outro: { href: string; rotulo: string } }) {
  return (
    <div className="flex min-h-screen flex-col bg-combina-background">
      <header className="border-b border-combina-border-base bg-combina-surface">
        <div className="mx-auto flex max-w-[1200px] items-center gap-3 px-4 py-2 md:px-8">
          <Link href="/" aria-label="Combina, ir para o início" className="inline-flex min-h-11 min-w-11 items-center justify-center -ml-1.5 px-1.5 sm:ml-0 sm:px-0">
            <Logo />
          </Link>
          <nav aria-label="Acesso" className="ml-auto flex items-center gap-2">
            <Link href="/auth/login" className="inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-bold text-combina-dark hover:bg-combina-background">Entrar</Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1200px] flex-1 gap-8 px-4 pb-16 pt-6 md:grid-cols-[240px_1fr] md:px-8 md:pt-10">
        <aside className="md:sticky md:top-6 md:self-start">
          <nav aria-label={`Sumário: ${titulo}`} className="flex flex-col gap-1 rounded-2xl bg-combina-surface p-4 shadow-card">
            <p className="px-2 pb-1 text-sm font-extrabold">Neste documento</p>
            <ol className="flex flex-col">
              {secoes.map((s, i) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm text-combina-text-subtle hover:bg-combina-background hover:text-combina-dark">
                    <span aria-hidden="true" className="w-5 text-right text-combina-text-muted">{i + 1}.</span> {s.titulo}
                  </a>
                </li>
              ))}
            </ol>
            <Link href={outro.href} className="mt-2 inline-flex min-h-11 items-center rounded-xl px-2 text-sm font-bold text-combina-primary-dark underline underline-offset-2">{outro.rotulo}</Link>
          </nav>
        </aside>

        <article className="flex min-w-0 flex-col gap-8">
          <header className="flex flex-col gap-3">
            <h1 className="text-3xl font-extrabold tracking-[-0.6px] md:text-4xl">{titulo}</h1>
            <p className="text-sm text-combina-text-muted">Versão {VERSAO_LEGAL} · em vigor desde {VIGENCIA_LEGAL}</p>
            <p className="rounded-2xl bg-combina-warning-bg p-4 text-sm font-medium text-combina-warning-text" role="note">{resumo}</p>
          </header>
          {secoes.map((s, i) => (
            <section key={s.id} id={s.id} aria-labelledby={`${s.id}-titulo`} className="flex scroll-mt-6 flex-col gap-3 rounded-2xl bg-combina-surface p-5 shadow-card md:p-6">
              <h2 id={`${s.id}-titulo`} className="text-xl font-extrabold tracking-[-0.3px]">{i + 1}. {s.titulo}</h2>
              <div className="flex flex-col gap-3 text-[15px] leading-[24px] text-combina-text-subtle [&_a]:font-semibold [&_a]:text-combina-primary-dark [&_a]:underline [&_a]:inline-block [&_a]:py-1 [&_li]:ml-5 [&_li]:list-disc [&_strong]:text-combina-dark">{s.corpo}</div>
            </section>
          ))}
        </article>
      </main>
      <RodapeLegal />
    </div>
  );
}
