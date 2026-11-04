'use client';

import { useState } from 'react';
import { classeBotao, classeBotaoSecundario } from './blocos';
import { Folha } from './folha';
import { Icone, type NomeIcone } from './icones';

interface Props {
  /** Texto do botão que abre o popup (também é o título, se `titulo` for omitido). */
  rotulo: string;
  titulo?: string;
  icone?: NomeIcone;
  variante?: 'primario' | 'secundario';
  children: React.ReactNode;
}

/**
 * Botão que abre um formulário curto num popup (folha no celular, diálogo no computador).
 * Dentro dele, `FormAcao` fecha o popup sozinho quando a ação termina com sucesso.
 * Páginas continuam sendo o caminho para fluxos longos.
 */
export function AbrirFolha({ rotulo, titulo, icone, variante = 'secundario', children }: Props) {
  const [aberta, setAberta] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setAberta(true)} aria-haspopup="dialog" className={variante === 'primario' ? classeBotao : classeBotaoSecundario}>
        {icone ? <Icone nome={icone} tamanho={16} /> : null} {rotulo}
      </button>
      <Folha aberta={aberta} aoFechar={() => setAberta(false)} titulo={titulo ?? rotulo}>
        {children}
      </Folha>
    </>
  );
}
