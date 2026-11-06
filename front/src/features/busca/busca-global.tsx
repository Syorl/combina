'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Folha } from '@/components/ui/folha';
import { Icone } from '@/components/ui/icones';
import { classeCampo } from '@/components/ui/campos';
import { buscarGlobal, type ResultadoBusca } from './actions';

/** Busca no topo: botão com lupa abre um popup com campo rotulado e sugestões agrupadas (fornecedores, eventos, contratações). */
export function BuscaGlobal() {
  const [aberta, setAberta] = useState(false);
  const [termo, setTermo] = useState('');
  const [resultados, setResultados] = useState<ResultadoBusca[]>([]);
  const [buscando, setBuscando] = useState(false);
  const pedido = useRef(0);

  // Atalho “/”: abre a busca de qualquer tela, menos enquanto a pessoa digita num campo.
  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      const alvo = e.target instanceof HTMLElement ? e.target : null;
      if (alvo && (alvo.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName))) return;
      e.preventDefault();
      setAberta(true);
    };
    // A busca grande do Início e o campo do centro do topo pedem para abrir a mesma busca.
    const aoPedir = () => setAberta(true);
    window.addEventListener('keydown', aoTeclar);
    window.addEventListener('combina:abrir-busca', aoPedir);
    return () => {
      window.removeEventListener('keydown', aoTeclar);
      window.removeEventListener('combina:abrir-busca', aoPedir);
    };
  }, []);

  useEffect(() => {
    const t = termo.trim();
    if (t.length < 2) return;
    const numero = ++pedido.current;
    const espera = setTimeout(async () => {
      setBuscando(true);
      const r = await buscarGlobal(t);
      if (numero !== pedido.current) return;
      setResultados(r);
      setBuscando(false);
    }, 250);
    return () => clearTimeout(espera);
  }, [termo]);

  const visiveis = termo.trim().length >= 2 ? resultados : [];
  const grupos = [...new Set(visiveis.map((r) => r.grupo))];

  return (
    <>
      <button type="button" onClick={() => setAberta(true)} aria-label="Buscar" aria-keyshortcuts="/" title="Buscar (tecla /)" aria-haspopup="dialog" className="flex size-11 items-center justify-center rounded-full hover:bg-combina-background">
        <Icone nome="busca" />
      </button>
      <Folha aberta={aberta} aoFechar={() => setAberta(false)} titulo="Buscar no Combina" voltarFecha>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="busca-global" className="text-sm font-semibold">O que você procura? <span className="font-normal text-combina-text-muted">Dica: aperte / em qualquer tela.</span></label>
          <input id="busca-global" type="search" autoFocus autoComplete="off" placeholder="Fornecedor, evento ou contratação" value={termo} onChange={(e) => setTermo(e.target.value)} className={classeCampo} />
        </div>
        <div role="status" aria-live="polite" className="sr-only">{buscando ? 'Buscando' : termo.trim().length >= 2 ? `${visiveis.length} resultados` : ''}</div>
        {termo.trim().length >= 2 && !buscando && visiveis.length === 0 ? <p className="text-sm text-combina-text-muted">Nada encontrado para “{termo.trim()}”. Tente outro nome.</p> : null}
        {grupos.map((g) => (
          <section key={g} aria-label={g} className="flex flex-col gap-1">
            <h3 className="text-xs font-extrabold text-combina-text-muted">{g}</h3>
            <ul>
              {visiveis.filter((r) => r.grupo === g).map((r) => (
                <li key={r.href}>
                  <Link href={r.href} onClick={() => setAberta(false)} className="flex min-h-12 flex-col justify-center rounded-2xl px-3 hover:bg-combina-background">
                    <span className="text-sm font-bold">{r.titulo}</span>
                    <span className="text-xs text-combina-text-muted">{r.detalhe}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </Folha>
    </>
  );
}
