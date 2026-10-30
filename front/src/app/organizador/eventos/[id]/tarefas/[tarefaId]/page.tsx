import { notFound } from 'next/navigation';
import { Pagina } from '@/components/layout/pagina';
import { AbasEvento, contextoEvento, pessoasDoEvento } from '@/features/eventos/contexto';
import { atualizarTarefa } from '@/features/tarefas/actions';
import { FormTarefa } from '@/features/tarefas/formularios';
import { paraInputData } from '@/lib/formatar';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { Tarefa } from '@/types/dominio';

export default async function EditarTarefa({ params }: { params: Promise<{ id: string; tarefaId: string }> }) {
  const { id, tarefaId: bruto } = await params;
  const evento = await contextoEvento(id);
  const tarefaId = exigirUuid(bruto);
  const [tarefas, pessoas] = await Promise.all([buscar<Tarefa[]>(`/eventos/${evento.id}/tarefas`), pessoasDoEvento(evento.id)]);
  const tarefa = tarefas.find((t) => t.id === tarefaId);
  if (!tarefa) notFound();
  return (
    <Pagina titulo={`Editar tarefa: ${tarefa.titulo}`}>
      <AbasEvento evento={evento} atual="tarefas" />
      <FormTarefa
        acao={atualizarTarefa.bind(null, evento.id, tarefaId)}
        enviar="Salvar alterações"
        pessoas={pessoas}
        mostrarStatus
        inicial={{
          titulo: tarefa.titulo,
          descricao: tarefa.descricao ?? '',
          prazo: tarefa.prazo ? paraInputData(tarefa.prazo) : '',
          responsavelId: tarefa.responsavelId ?? '',
          status: tarefa.status,
        }}
      />
    </Pagina>
  );
}
