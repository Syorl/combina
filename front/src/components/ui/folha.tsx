'use client';

import { m, useDragControls, useMotionValue } from 'motion/react';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useId, useRef } from 'react';
import { Icone } from './icones';

/** Dá a quem está dentro de uma folha o jeito de fechá-la (ex.: formulário que terminou com sucesso). */
const FolhaContexto = createContext<{ fechar: () => void } | null>(null);
export const useFolha = () => useContext(FolhaContexto);

interface Props {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  children: React.ReactNode;
  /** `direita`: no computador vira painel lateral encostado à direita (ex.: sacola). No celular é sempre folha. */
  lado?: 'baixo' | 'direita';
  /**
   * O gesto/botão de voltar do aparelho fecha a folha (empilha uma entrada no histórico enquanto ela está aberta).
   * Links dentro dela continuam funcionando: a entrada é desfeita antes de navegar. Não use em folhas que já são rota (`@modal`).
   */
  voltarFecha?: boolean;
}

/** Folhas com `voltarFecha` abertas agora (pela marca), para não desfazer a entrada de uma folha que reabriu. */
const abertas = new Set<string>();

const LIMITE_ARRASTE = 80; // px para baixo que fecham a folha
const VELOCIDADE_ARRASTE = 600; // px/s: um arremesso curto para baixo também fecha

/**
 * Folha (bottom sheet) no celular e diálogo centrado no computador, sobre o `<dialog>` nativo:
 * foco preso e fundo inerte (modal), Esc fecha, clique no fundo fecha e, no celular, arrastar a alça para baixo fecha.
 * A animação (CSS em globals.css) usa só transform/opacity e some em `prefers-reduced-motion`.
 */
export function Folha({ aberta, aoFechar, titulo, children, lado = 'baixo', voltarFecha = false }: Props) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const idTitulo = useId();
  const router = useRouter();
  const fecharRef = useRef(aoFechar);
  useEffect(() => {
    fecharRef.current = aoFechar;
  });
  /** Um link dentro da folha já desfez a entrada do histórico: a limpeza não volta de novo. */
  const saiuPorLink = useRef(false);

  useEffect(() => {
    if (!voltarFecha || !aberta) return;
    const marca = `folha-${idTitulo}`;
    abertas.add(marca);
    // Copia o estado atual (o do roteador do Next) e só acrescenta a marca: mesma URL, nada recarrega.
    // Se a marca já está no topo (efeito rodado de novo pelo StrictMode), não empilha outra.
    if (window.history.state?.combinaFolha !== marca) window.history.pushState({ ...(window.history.state ?? {}), combinaFolha: marca }, '', window.location.href);
    saiuPorLink.current = false;
    let ativa = true;
    const aoVoltar = () => {
      if (!ativa) return;
      ativa = false;
      fecharRef.current();
    };
    window.addEventListener('popstate', aoVoltar);
    return () => {
      window.removeEventListener('popstate', aoVoltar);
      abertas.delete(marca);
      if (!ativa || saiuPorLink.current) return;
      // Fechou por X, Esc, fundo ou arraste: tira a entrada que empilhamos (se ainda for a do topo e não reabriu).
      setTimeout(() => {
        if (!abertas.has(marca) && window.history.state?.combinaFolha === marca) window.history.back();
      }, 0);
    };
  }, [voltarFecha, aberta, idTitulo]);
  const y = useMotionValue(0);
  const arraste = useDragControls();

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (aberta) {
      d.removeAttribute('data-saindo');
      y.set(0);
      if (!d.open) {
        d.showModal();
        // showModal foca o primeiro item (o botão Fechar): leva o foco ao campo marcado como inicial, se houver.
        d.querySelector<HTMLElement>('[data-foco-inicial]')?.focus({ preventScroll: true });
      }
      return;
    }
    if (!d.open) return;
    d.close();
  }, [aberta, y]);

  return (
    <m.dialog
      ref={dialogo}
      style={{ y }}
      drag="y"
      dragControls={arraste}
      dragListener={false}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0.04, bottom: 0.7 }}
      dragMomentum={false}
      dragTransition={{ bounceStiffness: 500, bounceDamping: 38 }}
      onDragEnd={(_, info) => {
        if (info.offset.y > LIMITE_ARRASTE || info.velocity.y > VELOCIDADE_ARRASTE) aoFechar();
      }}
      className="folha"
      data-lado={lado === 'direita' ? 'direita' : undefined}
      onClickCapture={(e) => {
        if (!voltarFecha || window.history.state?.combinaFolha !== `folha-${idTitulo}`) return;
        const a = (e.target as HTMLElement).closest('a[href]');
        if (!(a instanceof HTMLAnchorElement) || a.target || a.origin !== window.location.origin || e.metaKey || e.ctrlKey || e.shiftKey) return;
        // Desfaz primeiro a entrada da folha e só então navega (senão o "voltar" levaria de volta à folha).
        e.preventDefault();
        const href = a.pathname + a.search + a.hash;
        saiuPorLink.current = true;
        const ir = () => {
          window.removeEventListener('popstate', ir);
          router.push(href);
        };
        window.addEventListener('popstate', ir);
        window.history.back();
      }}
      aria-labelledby={idTitulo}
      aria-modal="true"
      onCancel={(e) => {
        e.preventDefault();
        aoFechar();
      }}
      onClick={(e) => {
        if (e.target === dialogo.current) aoFechar();
      }}
    >
      {/* Alça de arraste (só faz sentido no celular; no computador fica escondida). */}
      <div
        aria-hidden="true"
        className="flex h-6 cursor-grab touch-none items-center justify-center md:hidden"
        onPointerDown={(e) => arraste.start(e)}
      >
        <span className="h-1.5 w-10 rounded-full bg-combina-border-focus" />
      </div>
      <div className="flex flex-col gap-4 px-5 pb-6 pt-2 md:pt-6">
        <div className="flex items-start justify-between gap-3">
          <h2 id={idTitulo} className="font-display text-[22px] font-bold leading-7 tracking-[-0.02em]">{titulo}</h2>
          <button type="button" onClick={aoFechar} aria-label="Fechar" className="sem-pilula -mr-2 -mt-1 flex size-11 shrink-0 items-center justify-center rounded-full border border-combina-border-base bg-combina-background/70 text-combina-text-muted hover:border-combina-primary hover:text-combina-dark">
            <Icone nome="fechar" tamanho={18} />
          </button>
        </div>
        {aberta ? <FolhaContexto.Provider value={{ fechar: aoFechar }}>{children}</FolhaContexto.Provider> : null}
      </div>
    </m.dialog>
  );
}
