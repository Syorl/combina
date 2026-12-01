import type { Metadata } from 'next';
import { Pagina } from '@/components/layout/pagina';
import { Acompanhamento } from '@/features/agora/acompanhamento';
import { notFound } from 'next/navigation';
import { normalizarPedido } from '@/features/agora/normalizar';
import { buscar, exigirUuid } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Seu pedido' };

export default async function PaginaPedido({ params }: { params: Promise<{ id: string }> }) {
  const id = exigirUuid((await params).id);
  const pedido = normalizarPedido(await buscar<unknown>(`/agora/pedidos/${id}`));
  if (!pedido) notFound();
  return (
    <Pagina titulo="Seu pedido" tituloOculto>
      <Acompanhamento inicial={pedido} />
    </Pagina>
  );
}
