'use client';

import { m, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { toast } from '@/components/ui/toasts';
import { useOcultarItem } from '@/components/ui/desfazer';
import { vibrar } from '@/lib/vibrar';
import { alternarFavorito } from './actions';

/**
 * Coração de favorito: otimista (muda na hora e desfaz com aviso se a API falhar) e com pulso ao favoritar.
 * `sobreFoto` dá o fundo branco para ler bem em cima de imagens.
 */
export function CoracaoFavorito({ fornecedorId, nome, inicial, sobreFoto = false }: { fornecedorId: string; nome: string; inicial: boolean; sobreFoto?: boolean }) {
  const [ativo, setAtivo] = useState(inicial);
  // Acompanha o servidor: depois de concluir a ação de visitante (ou favoritar em outra aba) a página é atualizada e o valor muda.
  const [inicialVisto, setInicialVisto] = useState(inicial);
  if (inicialVisto !== inicial) {
    setInicialVisto(inicial);
    setAtivo(inicial);
  }
  const [pulso, setPulso] = useState(0);
  const reduzido = useReducedMotion();
  const [erro, setErro] = useState<string | null>(null);
  const ocultar = useOcultarItem();

  async function alternar() {
    const novo = !ativo;
    setAtivo(novo);
    setErro(null);
    if (novo) {
      setPulso((p) => p + 1);
      vibrar(10);
    }
    // Remover é reversível: sem janela de confirmação, o cartão some na hora (se estiver numa lista) e o aviso oferece "Desfazer".
    if (!novo) ocultar?.(true);
    const r = await alternarFavorito(fornecedorId, novo);
    if (!r.ok) {
      setAtivo(!novo); // desfaz
      ocultar?.(false);
      setErro(r.erro ?? 'Não foi possível salvar o favorito.');
      return;
    }
    if (!novo) {
      toast(`${nome} removido dos favoritos.`, {
        acao: {
          rotulo: 'Desfazer',
          aoClicar: () =>
            void alternarFavorito(fornecedorId, true).then((volta) => {
              if (!volta.ok) return toast(volta.erro ?? 'Não foi possível desfazer.', { tipo: 'erro' });
              setAtivo(true);
              ocultar?.(false);
              toast('Favorito de volta.');
            }),
        },
      });
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={alternar}
        aria-pressed={ativo}
        aria-label={ativo ? `Remover ${nome} dos favoritos` : `Favoritar ${nome}`}
        className={`flex size-11 items-center justify-center rounded-full transition-colors ${sobreFoto ? 'bg-white/95 shadow-card' : 'bg-combina-background'} ${ativo ? 'text-combina-primary' : 'text-combina-dark'}`}
      >
        <m.span key={pulso} className="inline-flex" initial={pulso > 0 && !reduzido ? { scale: 0.6 } : false} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 520, damping: 14 }}>
          <svg width="22" height="22" viewBox="0 0 24 24" fill={ativo ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21.2l7.8-7.7 1-1.1a5.5 5.5 0 0 0 0-7.8z" />
          </svg>
        </m.span>
      </button>
      <span role="status" aria-live="polite" className="sr-only">{erro ?? (ativo ? 'Adicionado aos favoritos' : '')}</span>
    </>
  );
}
