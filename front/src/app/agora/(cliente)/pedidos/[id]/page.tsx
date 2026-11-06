import type { Metadata } from 'next';
import { Pagina } from '@/components/layout/pagina';
import { Acompanhamento } from '@/features/agora/acompanhamento';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { PedidoAgora } from '@/types/agora-cliente';

export const metadata: Metadata = { title: 'Seu pedido' };

export default async function PaginaPedido({ params }: { params: Promise<{ id: string }> }) {
  const id = exigirUuid((await params).id);
  const pedido = await buscar<PedidoAgora>(`/agora/pedidos/${id}`);
  return (
    <Pagina titulo="Seu pedido" tituloOculto>
      <Acompanhamento inicial={{ ...pedido, itens: pedido.itens ?? [], historico: pedido.historico ?? [] }} />
    </Pagina>
  );
}
