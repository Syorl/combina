'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Folha } from '@/components/ui/folha';
import { atalhosG, type PerfilBusca } from './comandos';

const JANELA_MS = 1500;

/** Falso quando a pessoa está digitando ou há um popup aberto: os atalhos de uma tecla ficam desligados. */
function podeUsarAtalho(e: KeyboardEvent): boolean {
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  const alvo = e.target instanceof HTMLElement ? e.target : null;
  if (alvo && (alvo.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName) || alvo.getAttribute('role') === 'combobox' || alvo.getAttribute('role') === 'textbox')) return false;
  return !document.querySelector('dialog[open]');
}

/** Atalhos de teclado globais: `g` depois `e`/`a`/`c` navega; `?` abre a lista. */
export function AtalhosGlobais({ perfil }: { perfil: PerfilBusca }) {
  const roteador = useRouter();
  const [ajuda, setAjuda] = useState(false);
  const esperandoG = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const destinos = atalhosG(perfil);
    const limpar = () => {
      if (esperandoG.current) clearTimeout(esperandoG.current);
      esperandoG.current = null;
    };
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.repeat || !podeUsarAtalho(e)) return;
      if (e.key === '?') {
        e.preventDefault();
        limpar();
        setAjuda(true);
        return;
      }
      if (esperandoG.current) {
        const destino = destinos[e.key.toLowerCase()];
        limpar();
        if (destino) {
          e.preventDefault();
          roteador.push(destino.href);
        }
        return;
      }
      if (e.key.toLowerCase() === 'g' && Object.keys(destinos).length > 0) {
        esperandoG.current = setTimeout(limpar, JANELA_MS);
      }
    };
    window.addEventListener('keydown', aoTeclar);
    return () => {
      window.removeEventListener('keydown', aoTeclar);
      limpar();
    };
  }, [perfil, roteador]);

  const destinos = atalhosG(perfil);
  const linhas: Array<[string, string]> = [
    ['Ctrl + K  ou  /', 'Abrir a busca e os comandos'],
    ...Object.entries(destinos).map(([tecla, d]) => [`g depois ${tecla}`, d.rotulo] as [string, string]),
    ['?', 'Mostrar esta lista'],
    ['Esc', 'Fechar janelas'],
  ];

  return (
    <Folha aberta={ajuda} aoFechar={() => setAjuda(false)} titulo="Atalhos de teclado">
      <dl className="flex flex-col divide-y divide-combina-border-light">
        {linhas.map(([tecla, descricao]) => (
          <div key={tecla} className="flex items-center justify-between gap-4 py-2.5">
            <dt><kbd className="rounded-md border border-combina-border-focus bg-combina-background px-2 py-1 text-sm font-bold">{tecla}</kbd></dt>
            <dd className="text-right text-sm">{descricao}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-combina-text-muted">Os atalhos de uma tecla ficam desligados enquanto você digita em um campo.</p>
    </Folha>
  );
}
