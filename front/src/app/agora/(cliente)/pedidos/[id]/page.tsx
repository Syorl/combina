import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Pagina } from '@/components/layout/pagina';
import { Icone } from '@/components/ui/icones';
import { Acompanhamento } from '@/features/agora/acompanhamento';
import { normalizarPedido } from '@/features/agora/normalizar';
import { chamarApi } from '@/lib/api';
import { formatarBRL } from '@/lib/formatar';
import { lerLocal } from '@/lib/local';
import { buscar, exigirUuid } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Seu pedido' };

interface ComplementosAgoraResposta {
  titulo: string;
  itens: Array<{
    id: string;
    nome: string;
    preco: string;
    categoria: string;
    fornecedorId: string;
    fornecedorNome: string;
    bairroNome: string | null;
  }>;
}

export default async function PaginaPedido({ params }: { params: Promise<{ id: string }> }) {
  const id = exigirUuid((await params).id);
  const local = await lerLocal();
  const [pedidoBruto, complementosResp] = await Promise.all([
    buscar<unknown>(`/agora/pedidos/${id}`),
    chamarApi<ComplementosAgoraResposta>('/recomendacoes/agora/complementos', {
      query: { categoria: 'COMIDA', bairroId: local?.bairro?.id },
    }),
  ]);
  const pedido = normalizarPedido(pedidoBruto);
  if (!pedido) notFound();
  const complementos = complementosResp.ok ? complementosResp.dados : null;

  return (
    <Pagina titulo="Seu pedido" tituloOculto>
      <Acompanhamento inicial={pedido} />

      {complementos && complementos.itens.length > 0 ? (
        <section
          aria-label="Que tal um complemento?"
          className="mt-4 flex flex-col gap-3 rounded-3xl border border-combina-border-focus bg-combina-primary-light/40 p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-combina-primary-dark">Complete o pedido</p>
              <h2 className="text-lg font-extrabold text-combina-dark">{complementos.titulo}</h2>
            </div>
            <Link href="/agora#abertos" className="text-xs font-bold text-combina-primary-dark hover:underline">
              Ver mais no Agora →
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {complementos.itens.slice(0, 3).map((item) => (
              <Link
                key={item.id}
                href={`/agora/fornecedores/${item.fornecedorId}`}
                className="comprime flex items-center justify-between gap-3 rounded-2xl bg-combina-surface p-3.5 shadow-card transition-shadow hover:shadow-marca"
              >
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-bold text-combina-dark">{item.nome}</span>
                  <span className="truncate text-xs text-combina-text-muted">
                    {item.fornecedorNome}{item.bairroNome ? ` · ${item.bairroNome}` : ''}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="text-sm font-extrabold tabular-nums text-combina-primary-dark">
                    {formatarBRL(item.preco)}
                  </span>
                  <Icone nome="seta" tamanho={14} className="text-combina-text-muted" />
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </Pagina>
  );
}
