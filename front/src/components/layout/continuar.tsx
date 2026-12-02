'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import { Icone, type NomeIcone } from '@/components/ui/icones';
import { lerRecentes, type Recente, type TipoRecente } from '@/lib/recentes';

const ROTULO: Record<TipoRecente, [string, NomeIcone]> = {
  evento: ['Último evento', 'calendario'],
  contratacao: ['Última contratação', 'documento'],
  conversa: ['Última conversa', 'mensagem'],
};

function assinar(aviso: () => void) {
  window.addEventListener('combina:recentes', aviso);
  window.addEventListener('storage', aviso);
  return () => {
    window.removeEventListener('combina:recentes', aviso);
    window.removeEventListener('storage', aviso);
  };
}

/** Atalhos para o último evento, contratação e conversa abertos neste aparelho. */
export function ContinuarDeOndeParou() {
  // O snapshot é o texto salvo (estável entre leituras); no servidor é vazio, então não há divergência na hidratação.
  const bruto = useSyncExternalStore(
    assinar,
    () => JSON.stringify(lerRecentes()),
    () => '{}',
  );
  const itens = (Object.entries(JSON.parse(bruto) as Partial<Record<TipoRecente, Recente>>) as Array<[TipoRecente, Recente]>)
    .filter(([tipo]) => ROTULO[tipo])
    .sort((a, b) => b[1].em - a[1].em);
  if (itens.length === 0) return null;
  return (
    <section aria-label="Continuar de onde parou" className="flex flex-col gap-3">
      <h2 className="font-display text-[20px] font-bold leading-7 tracking-[-0.02em] md:text-[22px]">Continuar de onde parou</h2>
      <ul className="grid gap-2 sm:grid-cols-3">
        {itens.map(([tipo, r]) => (
          <li key={tipo}>
            <Link href={r.href} className="cartao-clicavel flex min-h-14 items-center gap-3 px-4 py-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-combina-primary-light text-combina-primary-dark">
                <Icone nome={ROTULO[tipo][1]} tamanho={18} />
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-semibold text-combina-text-muted">{ROTULO[tipo][0]}</span>
                <span className="block truncate font-display text-sm font-bold">{r.titulo}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
