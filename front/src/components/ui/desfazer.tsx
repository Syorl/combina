'use client';

import { AnimatePresence, m, useReducedMotion } from 'motion/react';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useState } from 'react';
import type { EstadoForm } from '@/types/auth';
import { vibrar } from '@/lib/vibrar';
import { iconeDoRotulo } from './campos';
import { Icone, type NomeIcone } from './icones';
import { toast } from './toasts';

type Ocultar = (oculto: boolean) => void;
const ContextoItem = createContext<Ocultar | null>(null);

/** Avisa o item em volta (se houver) para sumir ou voltar; usado por quem faz a ação desfazível. */
export const useOcultarItem = (): Ocultar | null => useContext(ContextoItem);

/**
 * Casca de um item de lista que some na hora (fade + recolhe a altura) quando uma ação desfazível dentro dele é feita,
 * e volta se a pessoa tocar em "Desfazer" ou se a ação falhar. Depois que o servidor revalida, a lista real assume.
 */
export function ItemOtimista({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const [oculto, setOculto] = useState(false);
  const reduzido = useReducedMotion();
  return (
    <ContextoItem.Provider value={setOculto}>
      <AnimatePresence initial={false}>
        {oculto ? null : (
          <m.div
            className={className}
            initial={false}
            animate={{ opacity: 1, height: 'auto' }}
            exit={reduzido ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, height: 0, overflow: 'hidden', transition: { duration: 0.22, ease: [0.7, 0, 0.84, 0] } }}
          >
            {children}
          </m.div>
        )}
      </AnimatePresence>
    </ContextoItem.Provider>
  );
}

export type AcaoDeEstado = (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;

/**
 * Executa na hora uma ação REVERSÍVEL (sem janela de confirmação) e mostra "Feito. [ Desfazer ]" por 6 s.
 * "Desfazer" chama a ação inversa; se a ação falhar, o item volta e o erro aparece. Para o que não tem volta
 * (excluir de vez, cancelar com multa, apagar conta) continue usando `AcaoConfirmada`.
 */
export function AcaoDesfazivel({
  acao,
  inversa,
  rotulo,
  mensagem,
  icone,
  perigo = false,
  ocultaItem = false,
}: {
  acao: AcaoDeEstado;
  inversa: AcaoDeEstado;
  rotulo: string;
  /** Texto do aviso depois de feito, ex.: "Serviço pausado." */
  mensagem: string;
  icone?: NomeIcone | false;
  perigo?: boolean;
  /** Esconde já o item em volta (precisa estar dentro de um `ItemOtimista`). */
  ocultaItem?: boolean;
}) {
  const roteador = useRouter();
  const ocultar = useOcultarItem();
  const [pendente, setPendente] = useState(false);
  const nome = icone === false ? null : (icone ?? iconeDoRotulo(rotulo));
  const cor = perigo
    ? 'border border-combina-danger-text/35 bg-combina-surface text-combina-danger-text hover:bg-combina-danger-bg'
    : 'bg-combina-primary text-combina-on-primary hover:bg-combina-primary-hover';

  async function executar() {
    setPendente(true);
    if (ocultaItem) ocultar?.(true);
    const r = await acao({}, new FormData());
    setPendente(false);
    if (r.erro) {
      ocultar?.(false);
      toast(r.erro, { tipo: 'erro' });
      return;
    }
    vibrar(10);
    toast(mensagem, {
      acao: {
        rotulo: 'Desfazer',
        aoClicar: () =>
          void inversa({}, new FormData()).then((volta) => {
            if (volta.erro) return toast(volta.erro, { tipo: 'erro' });
            ocultar?.(false);
            toast('Desfeito.');
            roteador.refresh();
          }),
      },
    });
    roteador.refresh();
  }

  return (
    <button
      type="button"
      onClick={executar}
      disabled={pendente}
      className={`inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-[12px] px-5 py-2 font-semibold disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary ${cor}`}
    >
      {nome ? <Icone nome={nome} tamanho={16} /> : null}
      {pendente ? 'Aguarde...' : rotulo}
    </button>
  );
}
