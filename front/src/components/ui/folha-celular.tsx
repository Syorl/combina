'use client';

import { useState, useSyncExternalStore } from 'react';
import { AcaoPrincipalFixa } from './acao-principal-fixa';
import { Folha } from './folha';

const CONSULTA = '(min-width: 768px)';

const assinar = (aoMudar: () => void) => {
  const m = window.matchMedia(CONSULTA);
  m.addEventListener('change', aoMudar);
  return () => m.removeEventListener('change', aoMudar);
};

interface Props {
  /** Texto do botão que abre a folha no celular. */
  rotulo: string;
  titulo: string;
  /** `fixo` = ação principal fixa embaixo, de largura cheia (ex.: "Pedir orçamento"); `inline` = botão comum na página. */
  botao?: 'inline' | 'fixo';
  children: React.ReactNode;
}

/**
 * No computador o conteúdo aparece direto na página; no celular ele vira uma folha (bottom sheet) aberta por um botão.
 * O conteúdo existe uma vez só (nunca duplicado), então formulários e ids não conflitam.
 * Antes de hidratar assume celular: o conteúdo só aparece no clique, sem "salto" de layout.
 */
export function FolhaNoCelular({ rotulo, titulo, botao = 'inline', children }: Props) {
  const desktop = useSyncExternalStore(
    assinar,
    () => window.matchMedia(CONSULTA).matches,
    () => false,
  );
  const [aberta, setAberta] = useState(false);

  if (desktop) return <>{children}</>;
  const abrir = (
    <button
      type="button"
      onClick={() => setAberta(true)}
      className="inline-flex min-h-12 w-full items-center justify-center rounded-[12px] bg-combina-primary px-6 font-semibold text-combina-on-primary hover:bg-combina-primary-hover"
    >
      {rotulo}
    </button>
  );
  return (
    <>
      {botao === 'fixo' ? <AcaoPrincipalFixa>{abrir}</AcaoPrincipalFixa> : abrir}
      <Folha aberta={aberta} aoFechar={() => setAberta(false)} titulo={titulo}>
        {children}
      </Folha>
    </>
  );
}
