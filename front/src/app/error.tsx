'use client';

export default function Erro({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-4 px-4 py-8">
      <h1 className="text-2xl font-semibold text-slate-900">Algo deu errado</h1>
      <p role="alert">Não foi possível carregar esta página. Tente novamente em instantes.</p>
      <button
        type="button"
        onClick={reset}
        className="rounded-md bg-indigo-700 px-4 py-2 font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
      >
        Tentar de novo
      </button>
    </main>
  );
}
