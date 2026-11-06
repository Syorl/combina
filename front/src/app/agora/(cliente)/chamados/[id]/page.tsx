import type { Metadata } from 'next';
import { Pagina } from '@/components/layout/pagina';
import { AcompanharChamado } from '@/features/agora/chamado';
import { notFound } from 'next/navigation';
import { normalizarChamado } from '@/features/agora/normalizar';
import { buscar, exigirUuid } from '@/lib/servidor';

export const metadata: Metadata = { title: 'Pedido aberto' };

export default async function PaginaChamado({ params }: { params: Promise<{ id: string }> }) {
  const id = exigirUuid((await params).id);
  const chamado = normalizarChamado(await buscar<unknown>(`/agora/chamados/${id}`));
  if (!chamado) notFound();
  return (
    <Pagina titulo="Pedido aberto" descricao="Quem topar primeiro leva.">
      <AcompanharChamado inicial={chamado} />
    </Pagina>
  );
}
