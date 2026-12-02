'use client';

import Link from 'next/link';
import { useState, useTransition } from 'react';
import { Alerta } from '@/components/ui/campos';
import { confirmarEmail } from './seguranca-actions';

/** O clique do botão confirma (não confirma sozinho ao abrir o link: evita que pré-visualizadores de e-mail consumam o token). */
export function ConfirmarEmail({ token }: { token: string }) {
  const [pendente, iniciar] = useTransition();
  const [resultado, setResultado] = useState<{ ok: boolean; erro?: string; email?: string } | null>(null);

  if (resultado?.ok) {
    return (
      <div className="flex flex-col gap-3">
        <p role="status" className="rounded-2xl bg-combina-success-bg p-4 text-sm font-medium text-combina-success-text">
          E-mail confirmado! Agora você entra com <strong>{resultado.email}</strong>. As outras sessões foram encerradas.
        </p>
        <Link href="/conta" className="inline-flex min-h-12 items-center justify-center self-start rounded-full bg-combina-primary px-6 font-bold text-combina-on-primary">Voltar ao meu perfil</Link>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">Confirme que este é o seu novo e-mail para usá-lo no Combina.</p>
      <Alerta erro={resultado?.erro} />
      <button type="button" disabled={pendente} onClick={() => iniciar(async () => setResultado(await confirmarEmail(token)))} className="min-h-12 self-start rounded-full bg-combina-primary px-7 font-bold text-combina-on-primary hover:bg-combina-primary-hover disabled:opacity-60">
        {pendente ? 'Confirmando...' : 'Confirmar novo e-mail'}
      </button>
    </div>
  );
}
