import type { InputHTMLAttributes } from 'react';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600';

export function Campo({ rotulo, id, ...props }: { rotulo: string; id: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-800">
        {rotulo}
      </label>
      <input id={id} name={id} className={`rounded-md border border-slate-400 px-3 py-2 ${foco}`} {...props} />
    </div>
  );
}

export function Botao({ children, carregando }: { children: React.ReactNode; carregando: boolean }) {
  return (
    <button
      type="submit"
      disabled={carregando}
      className={`rounded-md bg-indigo-700 px-4 py-2 font-medium text-white hover:bg-indigo-800 disabled:opacity-60 ${foco}`}
    >
      {carregando ? 'Aguarde...' : children}
    </button>
  );
}

export function Alerta({ erro, mensagem }: { erro?: string; mensagem?: string }) {
  if (!erro && !mensagem) return null;
  return (
    <p
      role={erro ? 'alert' : 'status'}
      className={`rounded-md border px-3 py-2 text-sm ${erro ? 'border-red-300 bg-red-50 text-red-800' : 'border-green-300 bg-green-50 text-green-800'}`}
    >
      {erro ?? mensagem}
    </p>
  );
}

export function Cartao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-4 px-4 py-8">
      <h1 className="text-2xl font-semibold text-slate-900">{titulo}</h1>
      {children}
    </main>
  );
}
