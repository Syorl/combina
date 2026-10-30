import Link from 'next/link';
import type { InputHTMLAttributes } from 'react';
import { Logo } from './icones';

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

export const classeCampo = `w-full rounded-lg border-[1.5px] border-combina-border-focus bg-white px-3.5 py-3 text-base text-combina-dark placeholder:text-combina-text-muted ${foco}`;

export function Campo({ rotulo, id, ajuda, ...props }: { rotulo: string; id: string; ajuda?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-combina-dark">
        {rotulo}
      </label>
      <input id={id} name={id} aria-describedby={ajuda ? `${id}-ajuda` : undefined} className={classeCampo} {...props} />
      {ajuda ? (
        <p id={`${id}-ajuda`} className="text-[13px] leading-[18px] text-combina-text-muted">
          {ajuda}
        </p>
      ) : null}
    </div>
  );
}

export function Botao({ children, carregando }: { children: React.ReactNode; carregando: boolean }) {
  return (
    <button
      type="submit"
      disabled={carregando}
      className={`inline-flex min-h-12 items-center justify-center rounded-xl bg-combina-primary px-6 font-bold text-white transition-colors hover:bg-combina-primary-hover disabled:opacity-60 ${foco}`}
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
      className={`rounded-xl px-4 py-3 text-sm font-medium ${erro ? 'bg-combina-danger-bg text-combina-danger-text' : 'bg-combina-success-bg text-combina-success-text'}`}
    >
      {erro ?? mensagem}
    </p>
  );
}

/** Cartão centralizado das telas de acesso (entrar, criar conta, recuperar senha), com a marca no topo. */
export function Cartao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center gap-6 px-4 py-10">
      <Link href="/" aria-label="Combina, ir para o início" className="inline-flex min-h-11 items-center self-start">
        <Logo />
      </Link>
      <div className="flex flex-col gap-5 rounded-3xl bg-combina-surface p-6 shadow-card md:p-8">
        <h1 className="text-2xl font-extrabold tracking-[-0.4px]">{titulo}</h1>
        {children}
      </div>
    </main>
  );
}
