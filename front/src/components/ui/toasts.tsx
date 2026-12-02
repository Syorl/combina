'use client';

import { useEffect, useState } from 'react';
import { Icone } from './icones';

type Tipo = 'sucesso' | 'erro' | 'info';
interface Toast {
  id: number;
  saindo?: boolean;
  mensagem: string;
  tipo: Tipo;
  acao?: { rotulo: string; aoClicar: () => void };
}

let proximo = 1;
const ouvintes = new Set<(t: Toast) => void>();

/**
 * Mostra um aviso rápido (toast). Sucesso e info somem sozinhos; erro fica mais tempo.
 * Com `acao` (ex.: "Desfazer") o aviso dura 5 s: é o "desfazer em vez de confirmar" das ações reversíveis.
 */
export function toast(mensagem: string, opcoes: { tipo?: Tipo; acao?: Toast['acao'] } = {}): void {
  const t: Toast = { id: proximo++, mensagem, tipo: opcoes.tipo ?? 'sucesso', acao: opcoes.acao };
  ouvintes.forEach((o) => o(t));
}


/** Pilha de toasts no rodapé (acima da barra inferior no celular). Um único `<Toaster />` no layout raiz. */
export function Toaster() {
  const [itens, setItens] = useState<Toast[]>([]);

  useEffect(() => {
    const ouvir = (t: Toast) => {
      setItens((a) => [...a.slice(-2), t]);
      const ms = t.acao ? 5000 : t.tipo === 'erro' ? 7000 : 4500;
      setTimeout(() => {
        setItens((a) => a.map((x) => (x.id === t.id ? { ...x, saindo: true } : x)));
        setTimeout(() => setItens((a) => a.filter((x) => x.id !== t.id)), 150);
      }, ms);
    };
    ouvintes.add(ouvir);
    return () => {
      ouvintes.delete(ouvir);
    };
  }, []);

  // Saída animada: marca como saindo e remove depois de 150 ms.
  const fechar = (id: number) => {
    setItens((a) => a.map((x) => (x.id === id ? { ...x, saindo: true } : x)));
    setTimeout(() => setItens((a) => a.filter((x) => x.id !== id)), 150);
  };

  return (
    <div className="pilha-toasts sobre-barra pointer-events-none fixed inset-x-4 z-[70] mx-auto flex max-w-md flex-col gap-2">
      {itens.map((t) => (
        <div key={t.id} role={t.tipo === 'erro' ? 'alert' : 'status'} data-tipo={t.tipo} data-saindo={t.saindo ? '' : undefined} className="toast pointer-events-auto flex items-center gap-3 rounded-[18px] px-5 py-3 text-sm font-semibold text-white">
          <Icone nome={t.tipo === 'erro' ? 'alerta' : 'check'} tamanho={18} />
          <span className="flex-1">{t.mensagem}</span>
          {t.acao ? (
            <button
              type="button"
              onClick={() => {
                t.acao?.aoClicar();
                fechar(t.id);
              }}
              className="min-h-11 px-2 font-extrabold underline"
            >
              {t.acao.rotulo}
            </button>
          ) : null}
          <button type="button" aria-label="Fechar aviso" onClick={() => fechar(t.id)} className="flex size-11 items-center justify-center">
            <Icone nome="fechar" tamanho={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
