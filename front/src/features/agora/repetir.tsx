'use client';

import { useRouter } from 'next/navigation';
import { LogoFornecedor } from '@/components/ui/logo-fornecedor';
import { formatarBRL } from '@/lib/formatar';
import type { UltimoRepetivel } from '@/types/agora-cliente';
import { toast } from '@/components/ui/toasts';
import { lerSacola, restaurarSacola, totalItens } from '@/features/sacola/sacola';

/** "Repetir o último": troca a sacola pelos itens ainda ativos (com o preço de hoje) e abre o cardápio, com "Desfazer". */
export function RepetirUltimo({ ultimo }: { ultimo: UltimoRepetivel }) {
  const router = useRouter();
  const ativos = ultimo.itens.filter((i) => i.ativo !== false);
  if (ativos.length === 0) return null;
  const resumo = ativos.map((i) => `${i.quantidade}× ${i.nome}`).join(', ');
  const total = ativos.reduce((s, i) => s + Math.round(Number(i.preco) * 100) * i.quantidade, 0);
  return (
    <button
      type="button"
      onClick={() => {
        const anterior = lerSacola();
        restaurarSacola({
          fornecedor: { id: ultimo.fornecedor.id, nome: ultimo.fornecedor.nomeComercial, href: `/agora/fornecedores/${ultimo.fornecedor.id}` },
          itens: ativos.map((i) => ({ id: i.itemId, nome: i.nome, preco: Number(i.preco), quantidade: i.quantidade })),
        });
        if (totalItens(anterior) > 0) toast('O pedido anterior foi para a sacola.', { tipo: 'info', acao: { rotulo: 'Desfazer', aoClicar: () => restaurarSacola(anterior) } });
        router.push(`/agora/fornecedores/${ultimo.fornecedor.id}?modo=${ultimo.modo}`);
      }}
      className="sem-pilula comprime group flex w-full items-center gap-3 rounded-[22px] border border-combina-border-base bg-combina-surface p-3 text-left transition-colors hover:border-combina-primary"
    >
      <span className="relative">
        <LogoFornecedor logoUrl={ultimo.fornecedor.logoUrl} tamanho="size-12" />
        <span aria-hidden="true" className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full bg-combina-primary text-xs text-combina-on-primary transition-transform group-hover:-rotate-180">
          ↻
        </span>
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-bold">Repetir o último</span>
        <span className="truncate text-sm text-combina-text-muted">
          {ultimo.fornecedor.nomeComercial}: {resumo}
        </span>
      </span>
      <span className="shrink-0 font-bold tabular-nums">{formatarBRL((total / 100).toFixed(2))}</span>
    </button>
  );
}
