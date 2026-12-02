'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icone } from '@/components/ui/icones';

/**
 * Cabeçalho de página secundária no celular (< 768 px): ← com alvo de 44 px que leva ao nível de cima, o título truncado
 * e uma ação opcional à direita. Fica preso no topo e toma o lugar do cabeçalho global (CSS em globals.css), como nos
 * apps de entrega. O título aparece quando o h1 da página (`data-titulo-pagina`) sai da tela, para não repetir o nome.
 * No computador não aparece: lá a volta é pelas migalhas.
 */
export function CabecalhoSecundario({ titulo, voltar, acao }: { titulo: string; voltar: { href: string; rotulo: string }; acao?: React.ReactNode }) {
  const [mostrarTitulo, setMostrarTitulo] = useState(false);

  useEffect(() => {
    const h1 = document.querySelector('[data-titulo-pagina]');
    if (!h1) {
      // Página sem h1 marcado: o título fica sempre à vista.
      const t = setTimeout(() => setMostrarTitulo(true), 0);
      return () => clearTimeout(t);
    }
    const obs = new IntersectionObserver(([e]) => setMostrarTitulo(!e.isIntersecting), { rootMargin: '-56px 0px 0px 0px' });
    obs.observe(h1);
    return () => obs.disconnect();
  }, []);

  return (
    <header className="cabecalho-secundario vidro-regular vidro-barra sticky top-0 z-20 -mx-4 -mt-5 flex min-h-14 items-center gap-1 border-b border-combina-border-base px-1 md:hidden">
      <Link href={voltar.href} aria-label={`Voltar para ${voltar.rotulo}`} className="flex size-11 shrink-0 items-center justify-center rounded-full text-combina-dark hover:bg-combina-background focus-visible:outline-2 focus-visible:outline-combina-primary">
        <Icone nome="setaEsquerda" tamanho={22} />
      </Link>
      <p aria-hidden={!mostrarTitulo} className={`titulo-secundario min-w-0 flex-1 truncate text-[16px] font-extrabold tracking-[-0.2px] ${mostrarTitulo ? 'opacity-100' : 'opacity-0'}`}>
        {titulo}
      </p>
      {acao ? <div className="flex shrink-0 items-center">{acao}</div> : <span aria-hidden="true" className="size-11 shrink-0" />}
    </header>
  );
}
