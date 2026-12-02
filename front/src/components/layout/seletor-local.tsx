'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icone } from '@/components/ui/icones';

/**
 * Local do evento no topo: leva ao popup de localização (folha no celular), voltando para a página atual.
 * `pilula`: cidade compacta no cabeçalho; `endereco`: no Início, "Seu evento em / Bairro, Cidade ▾" como endereço de entrega.
 */
export function SeletorLocal({ rotulo, variante = 'pilula' }: { rotulo: string | null; variante?: 'pilula' | 'endereco' }) {
  const caminho = usePathname();
  const href = `/localizacao?voltar=${encodeURIComponent(caminho)}`;
  if (variante === 'endereco') {
    const texto = rotulo ?? 'Escolher bairro';
    return (
      <Link href={href} className="group flex min-h-11 min-w-0 max-w-[15rem] flex-col justify-center rounded-xl px-1 md:max-w-[16rem]">
        <span className="sr-only">Local: </span>
        <span className="text-[11px] font-semibold leading-4 text-combina-text-muted">Seu evento em </span>
        <span className="flex min-w-0 items-center gap-1 text-[15px] font-extrabold leading-5 text-combina-dark group-hover:text-combina-primary-hover">
          <span className="truncate">{texto}</span>
          <Icone nome="chevronBaixo" tamanho={16} className="shrink-0 text-combina-primary" />
        </span>
        {rotulo ? <span className="sr-only">, mudar bairro ou cidade</span> : null}
      </Link>
    );
  }
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 max-w-[7.5rem] shrink-0 items-center gap-1.5 rounded-full border-[1.5px] border-combina-border-focus px-3 text-sm font-bold text-combina-dark transition-colors hover:bg-combina-background sm:max-w-[11rem] md:max-w-[13rem] md:px-3.5"
    >
      <Icone nome="pino" tamanho={16} className="text-combina-primary" />
      {rotulo ? <span className="sr-only">Local: </span> : null}
      <span className="truncate">{rotulo ?? 'Escolher cidade'}</span>
      {rotulo ? <span className="sr-only">, mudar bairro ou cidade</span> : null}
    </Link>
  );
}
