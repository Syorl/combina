'use client';

import { animate } from 'motion/react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

export interface Estatisticas {
  fornecedoresAprovados: number;
  cidadesAtendidas: number;
  categorias: number;
  eventosRealizados: number;
}

const formatar = (n: number) => new Intl.NumberFormat('pt-BR').format(n);

/**
 * Número que conta de zero até o valor quando a frase entra na tela (uma vez). O servidor, quem está sem JS e o
 * leitor de tela recebem o valor final; com movimento reduzido ele aparece direto.
 */
const assinarMovimento = (avisar: () => void) => {
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', avisar);
  return () => mq.removeEventListener('change', avisar);
};

function Numero({ valor, ativo, atraso }: { valor: number; ativo: boolean; atraso: number }) {
  // No servidor vale "reduzido" (mostra o valor final); no navegador, a preferência real.
  const reduzido = useSyncExternalStore(assinarMovimento, () => window.matchMedia('(prefers-reduced-motion: reduce)').matches, () => true);
  const [atual, setAtual] = useState(0);
  const direto = reduzido || valor < 2;

  useEffect(() => {
    if (!ativo || direto) return;
    const c = animate(0, valor, { duration: 1.4, delay: atraso, ease: [0.16, 1, 0.3, 1], onUpdate: (v) => setAtual(Math.round(v)) });
    return () => c.stop();
  }, [ativo, direto, valor, atraso]);

  return (
    <span className="numero-vivo">
      <span aria-hidden="true" className="tabular-nums">{formatar(direto ? valor : atual)}</span>
      <span className="sr-only">{formatar(valor)}</span>
    </span>
  );
}

/**
 * "Números vivos" da página inicial pública (`GET /publico/estatisticas`), escritos como uma frase em vez de um
 * painel de indicadores: fornecedores, cidades, categorias e eventos.
 */
export function NumerosVivos({ e }: { e: Estatisticas }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [ativo, setAtivo] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([x]) => {
        if (x.isIntersecting) {
          setAtivo(true);
          io.disconnect();
        }
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const plural = (n: number, um: string, varios: string) => (n === 1 ? um : varios);

  return (
    <p ref={ref} className="numeros-vivos max-w-[24ch] text-[32px] font-extrabold leading-[42px] tracking-[-0.8px] md:text-[56px] md:leading-[68px] md:tracking-[-1.6px] lg:text-[64px] lg:leading-[76px]">
      Hoje são <Numero valor={e.fornecedoresAprovados} ativo={ativo} atraso={0} /> {plural(e.fornecedoresAprovados, 'fornecedor aprovado', 'fornecedores aprovados')} em{' '}
      <Numero valor={e.cidadesAtendidas} ativo={ativo} atraso={0.15} /> {plural(e.cidadesAtendidas, 'cidade', 'cidades')}, de{' '}
      <Numero valor={e.categorias} ativo={ativo} atraso={0.3} /> {plural(e.categorias, 'categoria', 'categorias')} de serviço
      {e.eventosRealizados > 0 ? (
        <>
          , e <Numero valor={e.eventosRealizados} ativo={ativo} atraso={0.45} /> {plural(e.eventosRealizados, 'evento já combinado', 'eventos já combinados')}
        </>
      ) : null}
      .
    </p>
  );
}
