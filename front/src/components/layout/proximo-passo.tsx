import Link from 'next/link';
import { Icone, type NomeIcone } from '@/components/ui/icones';

export interface Passo {
  href: string;
  titulo: string;
  detalhe: string;
  icone: NomeIcone;
}

/** Até 3 atalhos do que fazer agora, calculados do estado do usuário (o primeiro é o destaque). */
export function ProximoPasso({ passos }: { passos: Passo[] }) {
  if (passos.length === 0) return null;
  return (
    <section aria-label="Próximo passo" className="flex flex-col gap-2">
      <h2 className="text-xl font-extrabold tracking-[-0.3px]">Próximo passo</h2>
      <ul className="flex flex-col gap-2">
        {passos.slice(0, 3).map((p, i) => (
          <li key={p.href + p.titulo} className="anim-entrar" style={{ ['--i' as string]: i }}>
            <Link
              href={p.href}
              className={`comprime flex min-h-14 items-center gap-3 rounded-2xl p-4 transition-shadow hover:shadow-marca ${i === 0 ? 'bg-combina-primary text-white shadow-marca' : 'bg-combina-surface shadow-card'}`}
            >
              <span aria-hidden="true" className={`flex size-10 shrink-0 items-center justify-center rounded-full ${i === 0 ? 'bg-white/20' : 'bg-combina-primary-light text-combina-primary-dark'}`}>
                <Icone nome={p.icone} tamanho={20} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-extrabold">{p.titulo}</span>
                <span className={`text-sm ${i === 0 ? 'text-white/85' : 'text-combina-text-muted'}`}>{p.detalhe}</span>
              </span>
              <Icone nome="seta" tamanho={18} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
