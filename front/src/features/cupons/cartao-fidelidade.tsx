'use client';

import { m, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { Icone } from '@/components/ui/icones';
import { MOLA } from '@/components/ui/movimento';
import { cartaoFidelidade, type CartaoFidelidade } from './actions';

/**
 * Cartão fidelidade do cliente numa loja: um círculo por pedido concluído. Quando um selo novo aparece (o pedido acabou
 * de ser concluído) ele "carimba" com uma animação. Não mostra nada se a loja não tem cartão.
 */
export function CartaoFidelidadeAgora({ perfilFornecedorId, recarregarEm }: { perfilFornecedorId: string; /** Muda quando o pedido muda de status, para reler os selos. */ recarregarEm?: string }) {
  const reduzido = useReducedMotion();
  const [cartao, setCartao] = useState<CartaoFidelidade | null>(null);
  const [novo, setNovo] = useState<number | null>(null);
  const anterior = useRef<number | null>(null);

  useEffect(() => {
    let vivo = true;
    void cartaoFidelidade(perfilFornecedorId).then((c) => {
      if (!vivo) return;
      if (c.ativo && anterior.current !== null && (c.selos ?? 0) > anterior.current) setNovo((c.selos ?? 1) - 1);
      anterior.current = c.ativo ? (c.selos ?? 0) : null;
      setCartao(c);
    });
    return () => {
      vivo = false;
    };
  }, [perfilFornecedorId, recarregarEm]);

  if (!cartao?.ativo || !cartao.pedidosNecessarios) return null;
  const total = cartao.pedidosNecessarios;
  const selos = cartao.selos ?? 0;

  return (
    <section aria-label="Cartão fidelidade" className="flex flex-col gap-3 rounded-[24px] bg-combina-primary-light p-4 md:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-combina-primary text-combina-on-primary"><Icone nome="estrela" tamanho={20} /></span>
        <div className="min-w-0">
          <p className="font-bold text-combina-primary-dark">Cartão fidelidade</p>
          <p className="text-sm text-combina-text-subtle">{cartao.descricao}</p>
        </div>
      </div>
      <ol className="flex flex-wrap gap-2" aria-label={`${selos} de ${total} selos`}>
        {Array.from({ length: total }, (_, i) => {
          const cheio = i < selos;
          return (
            <li key={i} className={`grid size-9 place-items-center rounded-full border-2 ${cheio ? 'border-combina-primary bg-combina-primary text-combina-on-primary' : 'border-dashed border-combina-primary/50 text-combina-primary/40'}`}>
              {cheio ? (
                <m.span
                  initial={novo === i && !reduzido ? { scale: 2.4, rotate: -25, opacity: 0 } : false}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  transition={MOLA}
                  className="grid place-items-center"
                >
                  <Icone nome="check" tamanho={18} />
                </m.span>
              ) : (
                <span className="text-xs font-bold tabular-nums">{i + 1}</span>
              )}
            </li>
          );
        })}
      </ol>
      <p role="status" className={`text-sm font-bold ${cartao.premioDisponivel ? 'text-combina-success-text' : 'text-combina-text-subtle'}`}>
        {cartao.premioDisponivel ? 'Cartão completo! O prêmio entra automaticamente no seu próximo pedido.' : `Faltam ${total - selos} ${total - selos === 1 ? 'pedido' : 'pedidos'} para o prêmio.`}
      </p>
    </section>
  );
}
