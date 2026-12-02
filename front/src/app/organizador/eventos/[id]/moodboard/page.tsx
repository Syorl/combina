import type { Metadata } from 'next';
import { Pagina } from '@/components/layout/pagina';
import { AbasEvento, contextoEvento } from '@/features/eventos/contexto';
import { Mural } from '@/features/moodboard/mural';
import { buscar } from '@/lib/servidor';
import type { Moodboard } from '@/types/dominio';

export const metadata: Metadata = { title: 'Moodboard' };

/** Moodboard do evento: o dono monta; a equipe ativa vê só para leitura (a API decide quem pode editar). */
export default async function PaginaMoodboard({ params }: { params: Promise<{ id: string }> }) {
  const evento = await contextoEvento((await params).id);
  const moodboard = await buscar<Moodboard>(`/eventos/${evento.id}/moodboard`);
  return (
    <Pagina
      titulo="Moodboard"
      descricao={
        moodboard.podeEditar
          ? <>As referências de <strong className="text-combina-dark">{evento.nome}</strong>, num mural só. Anexe ao pedir orçamento e o fornecedor vê exatamente o que você imagina.</>
          : <>As referências que o organizador juntou para <strong className="text-combina-dark">{evento.nome}</strong>.</>
      }
    >
      <AbasEvento evento={evento} atual="moodboard" />
      <Mural inicial={moodboard} />
    </Pagina>
  );
}
