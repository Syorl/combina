'use client';

import { FormAcao } from '@/components/ui/form-acao';
import { IlustracaoCategoria } from '@/components/ui/ilustracoes';
import { formatarBRL } from '@/lib/formatar';
import type { EstadoForm } from '@/types/auth';
import type { Categoria } from '@/types/dominio';

export interface OpcaoSubstituto {
  id: string;
  nome: string;
  local: string;
  categoria: Categoria;
  foto: { url: string; alt: string } | null;
  nota: string;
  distancia: string;
  preco: string | null;
  /** Diferença para o valor do contrato cancelado (negativo = mais barato). */
  diferenca: number;
}

/** Seleção múltipla de substitutos + "pedido urgente" (uma só ação envia a solicitação a todos os marcados). */
export function FormSubstitutos({ acao, opcoes }: { acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>; opcoes: OpcaoSubstituto[] }) {
  return (
    <FormAcao acao={acao} enviar="Pedido urgente aos selecionados">
      {() => (
        <fieldset className="flex flex-col gap-3">
          <legend className="text-sm font-semibold">Marque quem deve receber o pedido (até 10)</legend>
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {opcoes.map((o, i) => (
              <li key={o.id} className="anim-entrar" style={{ ['--i' as string]: i }}>
                <label className="flex min-h-12 cursor-pointer gap-3 rounded-2xl border-[1.5px] border-combina-border-focus bg-white p-3 transition-shadow has-[:checked]:border-combina-primary has-[:checked]:bg-combina-primary-light has-[:checked]:shadow-marca has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-combina-primary">
                  <input type="checkbox" name="fornecedorIds" value={o.id} className="mt-1 size-5 shrink-0 accent-[var(--color-combina-primary)]" />
                  <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-combina-background">
                    {o.foto ? (
                      // eslint-disable-next-line @next/next/no-img-element -- rota própria já otimizada pela API
                      <img src={o.foto.url} alt={o.foto.alt} width={64} height={64} loading="lazy" className="size-16 object-cover" />
                    ) : (
                      <IlustracaoCategoria categoria={o.categoria} className="size-12" />
                    )}
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5 text-sm">
                    <span className="truncate font-extrabold">{o.nome}</span>
                    <span className="text-xs text-combina-text-muted">{o.local} · {o.distancia}</span>
                    <span>{o.nota}</span>
                    <span className="font-semibold">
                      {o.preco ? `a partir de ${formatarBRL(o.preco)}` : 'Preço sob consulta'}
                      {o.preco ? (
                        <span className={o.diferenca > 0 ? ' text-combina-danger-text' : o.diferenca < 0 ? ' text-combina-success-text' : ' text-combina-text-muted'}>
                          {' '}({o.diferenca > 0 ? '+' : o.diferenca < 0 ? '−' : ''}{formatarBRL(Math.abs(o.diferenca).toFixed(2))} vs. o contrato)
                        </span>
                      ) : null}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>
      )}
    </FormAcao>
  );
}
