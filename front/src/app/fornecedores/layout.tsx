import Link from 'next/link';
import { classeBotaoEscuro } from '@/components/ui/blocos';
import { Logo } from '@/components/ui/icones';

/**
 * Casca das páginas públicas de fornecedores (vitrines por cidade e lojas). Não lê sessão nem cookie:
 * a mesma página serve a qualquer visitante e ao Google, e pode ficar em cache.
 */
export default function LayoutPublico({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-combina-background">
      <header className="border-b border-combina-border-base bg-combina-surface">
        <div className="mx-auto flex max-w-[1200px] items-center gap-3 px-4 py-2 md:px-8">
          <Link href="/" aria-label="Combina, ir para o início" className="inline-flex min-h-11 min-w-11 items-center justify-center -ml-1.5 px-1.5 sm:ml-0 sm:px-0">
            <Logo />
          </Link>
          <nav aria-label="Acesso" className="ml-auto flex items-center gap-2">
            <Link href="/auth/login" className="inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-bold text-combina-dark hover:bg-combina-background">Entrar</Link>
            <Link href="/auth/cadastro" className={`${classeBotaoEscuro} min-h-11 text-sm`}>Criar conta</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[1200px] flex-1 flex-col gap-6 px-4 pb-16 pt-6 md:px-8 md:pt-10">{children}</main>
      <footer className="border-t border-combina-border-base bg-combina-surface">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-combina-text-muted md:px-8">
          <span>Combina: planejamento de eventos, do pedido ao dia da festa.</span>
          <Link href="/auth/cadastro" className="inline-flex min-h-11 items-center font-semibold text-combina-dark underline underline-offset-2">Tenho um negócio de eventos</Link>
          <nav aria-label="Informações legais" className="flex flex-wrap gap-x-4">
            <Link href="/termos" className="inline-flex min-h-11 items-center font-semibold text-combina-dark underline underline-offset-2">Termos de uso</Link>
            <Link href="/privacidade" className="inline-flex min-h-11 items-center font-semibold text-combina-dark underline underline-offset-2">Política de privacidade</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
