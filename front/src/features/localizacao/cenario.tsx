import { Logo } from '@/components/ui/icones';

/**
 * Fundo para quando /localizacao é aberta direto pela URL: um esboço do app (cabeçalho, destaque e cartões)
 * que o vidro do popup desfoca, em vez de um fundo preto vazio. Só decorativo.
 */
export function Cenario() {
  return (
    <div aria-hidden="true" inert className="cenario-vidro">
      <div className="border-b border-combina-border-base bg-combina-surface">
        <div className="mx-auto flex max-w-[1200px] items-center gap-4 px-4 py-3 md:px-8">
          <Logo />
          <div className="ml-auto h-9 w-28 rounded-full bg-combina-border-light" />
          <div className="size-9 rounded-full bg-combina-primary-light" />
        </div>
      </div>
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-8 md:px-8">
        <div className="h-44 rounded-3xl bg-combina-dark md:h-56" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex flex-col gap-3 rounded-3xl bg-combina-surface p-4 shadow-card">
              <div className="aspect-[4/3] rounded-2xl bg-combina-primary-light" />
              <div className="h-4 w-2/3 rounded-full bg-combina-border-base" />
              <div className="h-3 w-1/2 rounded-full bg-combina-border-light" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
