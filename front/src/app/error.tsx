'use client';

import { ErroComTentar } from '@/components/ui/estados';
import { Logo } from '@/components/ui/icones';

export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col items-center justify-center gap-5 px-4 py-10 text-center">
      <Logo />
      <h1 className="text-2xl font-extrabold tracking-[-0.4px]">Algo deu errado</h1>
      <ErroComTentar mensagem="Não foi possível carregar esta página. Tente novamente em instantes." aoTentar={reset} />
    </main>
  );
}
