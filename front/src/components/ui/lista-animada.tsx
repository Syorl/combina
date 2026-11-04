'use client';

import { AnimatePresence, m } from 'motion/react';
import type { CSSProperties, Ref } from 'react';

/** Curvas dos tokens `--ease-saida` / `--ease-entrada` (globals.css). */
const SAIDA = [0.16, 1, 0.3, 1] as const;
const ENTRADA = [0.7, 0, 0.84, 0] as const;

/**
 * Lista com remoção e reordenação animadas. Só a casca é cliente: os itens continuam renderizados no servidor
 * e chegam como `children` (cada um um `<ItemAnimado key=…>`). Quando uma Server Action revalida a página,
 * o item que sumiu do payload sai com fade e os vizinhos deslizam para o lugar (`layout` + `popLayout`).
 *
 * A entrada em cascata da primeira pintura é CSS (`anim-cascata`, 30 ms por item, teto de 6): funciona antes
 * do JS e não esconde conteúdo do SSR. O Motion só anima itens que chegam depois (ex.: tarefa nova).
 */
export function ListaAnimada({ children, className = '', ...resto }: { children: React.ReactNode; className?: string } & Omit<React.ComponentProps<'ul'>, 'children' | 'className'>) {
  return (
    <ul className={`relative ${className}`} {...resto}>
      <AnimatePresence initial={false} mode="popLayout">
        {children}
      </AnimatePresence>
    </ul>
  );
}

export function ItemAnimado({ children, className = '', indice = 0, style, ref }: { children: React.ReactNode; className?: string; indice?: number; style?: CSSProperties; ref?: Ref<HTMLLIElement> }) {
  return (
    <m.li
      ref={ref}
      layout="position"
      className={`anim-cascata ${className}`}
      style={{ ['--i' as string]: indice, ...style }}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.15, ease: ENTRADA } }}
      transition={{ duration: 0.2, ease: SAIDA, layout: { type: 'spring', stiffness: 500, damping: 40, mass: 0.8 } }}
    >
      {children}
    </m.li>
  );
}
