import type { Metadata } from 'next';
import { Pagina } from '@/components/layout/pagina';
import { AcompanharChamado } from '@/features/agora/chamado';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { ChamadoAgora } from '@/types/agora-cliente';

export const metadata: Metadata = { title: 'Pedido aberto' };

export default async function PaginaChamado({ params }: { params: Promise<{ id: string }> }) {
  const id = exigirUuid((await params).id);
  const chamado = await buscar<ChamadoAgora>(`/agora/chamados/${id}`);
  return (
    <Pagina titulo="Pedido aberto" descricao="Quem topar primeiro leva.">
      <AcompanharChamado inicial={{ ...chamado, convidados: chamado.convidados ?? [] }} />
    </Pagina>
  );
}
