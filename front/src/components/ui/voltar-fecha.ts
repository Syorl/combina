'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useId, useRef } from 'react';

/** Diálogos abertos agora (pela marca), para não desfazer a entrada de um que reabriu (StrictMode). */
const abertos = new Set<string>();

/**
 * O gesto/botão de voltar do aparelho fecha o diálogo em vez de sair da tela: enquanto ele está aberto, uma entrada
 * com a mesma URL fica no histórico (o estado do roteador do Next é copiado, só ganha a marca `combinaFolha`).
 * - Voltar com dois diálogos empilhados fecha só o de cima.
 * - Fechar por X, Esc, fundo ou arraste desfaz a entrada (history.back).
 * - `navegar(href)`: para sair do diálogo indo a outra tela, desfaz a entrada primeiro e só então navega
 *   (senão o "voltar" na tela nova levaria de volta ao diálogo).
 * Não use em diálogos que já são rota (`@modal`) e fecham com router.back().
 */
export function useVoltarFecha(aberto: boolean, aoFechar: () => void, ativo = true) {
  const id = useId();
  const marca = `folha-${id}`;
  const router = useRouter();
  const fecharRef = useRef(aoFechar);
  useEffect(() => {
    fecharRef.current = aoFechar;
  });
  /** Já desfez a entrada por conta própria (navegar): a limpeza não volta de novo. */
  const saiu = useRef(false);

  useEffect(() => {
    if (!ativo || !aberto) return;
    abertos.add(marca);
    if (window.history.state?.combinaFolha !== marca) window.history.pushState({ ...(window.history.state ?? {}), combinaFolha: marca }, '', window.location.href);
    saiu.current = false;
    let ativa = true;
    const aoVoltar = () => {
      // Ainda na nossa entrada: o voltar era de um diálogo aberto por cima deste.
      if (!ativa || window.history.state?.combinaFolha === marca) return;
      ativa = false;
      fecharRef.current();
    };
    window.addEventListener('popstate', aoVoltar);
    return () => {
      window.removeEventListener('popstate', aoVoltar);
      abertos.delete(marca);
      if (!ativa || saiu.current) return;
      setTimeout(() => {
        if (!abertos.has(marca) && window.history.state?.combinaFolha === marca) window.history.back();
      }, 0);
    };
  }, [ativo, aberto, marca]);

  const navegar = useCallback(
    (href: string) => {
      if (!ativo || window.history.state?.combinaFolha !== marca) {
        router.push(href);
        return;
      }
      saiu.current = true;
      const ir = () => {
        window.removeEventListener('popstate', ir);
        router.push(href);
      };
      window.addEventListener('popstate', ir);
      window.history.back();
    },
    [ativo, marca, router],
  );

  /** Para `onClickCapture` do diálogo: links internos dentro dele navegam com `navegar`. */
  const aoClicarCaptura = useCallback(
    (e: React.MouseEvent) => {
      if (!ativo || window.history.state?.combinaFolha !== marca) return;
      const a = (e.target as HTMLElement).closest('a[href]');
      if (!(a instanceof HTMLAnchorElement) || a.target || a.origin !== window.location.origin || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      navegar(a.pathname + a.search + a.hash);
    },
    [ativo, marca, navegar],
  );

  return { navegar, aoClicarCaptura };
}
