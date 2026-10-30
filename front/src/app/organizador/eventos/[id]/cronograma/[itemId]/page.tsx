import { notFound } from 'next/navigation';
import { Pagina } from '@/components/layout/pagina';
import { atualizarItem } from '@/features/agenda/actions';
import { FormItem } from '@/features/agenda/formularios';
import { AbasEvento, contextoEvento } from '@/features/eventos/contexto';
import { paraInputDataHora } from '@/lib/formatar';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { ItemCronograma } from '@/types/dominio';

export default async function EditarItem({ params }: { params: Promise<{ id: string; itemId: string }> }) {
  const { id, itemId: bruto } = await params;
  const evento = await contextoEvento(id);
  const itemId = exigirUuid(bruto);
  const item = (await buscar<ItemCronograma[]>(`/eventos/${evento.id}/cronograma`)).find((i) => i.id === itemId && i.origem === 'MANUAL');
  if (!item) notFound();
  return (
    <Pagina titulo={`Editar: ${item.atividade}`}>
      <AbasEvento evento={evento} atual="cronograma" />
      <FormItem
        acao={atualizarItem.bind(null, evento.id, itemId)}
        enviar="Salvar alterações"
        inicial={{
          atividade: item.atividade,
          inicio: paraInputDataHora(item.inicio),
          fim: item.fim ? paraInputDataHora(item.fim) : '',
          local: item.local ?? '',
          observacao: item.observacao ?? '',
        }}
      />
    </Pagina>
  );
}
