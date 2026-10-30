'use client';

import { Icone, Logo } from '@/components/ui/icones';

export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col items-center justify-center gap-5 px-4 py-10 text-center">
      <Logo />
      <span className="flex size-14 items-center justify-center rounded-full bg-combina-danger-bg text-combina-danger-text">
        <Icone nome="alerta" tamanho={26} />
      </span>
      <h1 className="text-2xl font-extrabold tracking-[-0.4px]">Algo deu errado</h1>
      <p role="alert" className="text-combina-text-subtle">Não foi possível carregar esta página. Tente novamente em instantes.</p>
      <button
        type="button"
        onClick={reset}
        className="inline-flex min-h-12 items-center justify-center rounded-xl bg-combina-primary px-6 font-bold text-white hover:bg-combina-primary-hover"
      >
        Tentar de novo
      </button>
    </main>
  );
}
