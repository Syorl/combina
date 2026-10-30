'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icone } from '@/components/ui/icones';

/** Pílula de local do cabeçalho: mostra a cidade escolhida e leva à tela de localização, voltando para a página atual. */
export function SeletorLocal({ rotulo }: { rotulo: string | null }) {
  const caminho = usePathname();
  const href = `/localizacao?voltar=${encodeURIComponent(caminho)}`;
  return (
    <Link
      href={href}
      aria-label={rotulo ? `Local: ${rotulo}. Mudar cidade` : 'Escolher cidade'}
      className="inline-flex min-h-11 max-w-[7.5rem] items-center gap-1.5 rounded-full border-[1.5px] border-combina-border-focus px-3 text-sm sm:max-w-[11rem] font-bold text-combina-dark transition-colors hover:bg-combina-background md:max-w-[15rem] md:px-3.5"
    >
      <Icone nome="pino" tamanho={16} className="text-combina-primary" />
      <span className="truncate">{rotulo ?? 'Escolher cidade'}</span>
    </Link>
  );
}
