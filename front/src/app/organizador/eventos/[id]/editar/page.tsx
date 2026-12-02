import { redirect } from 'next/navigation';
import { Pagina } from '@/components/layout/pagina';
import { atualizarEvento } from '@/features/eventos/actions';
import { FormEvento } from '@/features/eventos/form-evento';
import { paraInputDataHora } from '@/lib/formatar';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { Evento } from '@/types/dominio';

export default async function EditarEvento({ params }: { params: Promise<{ id: string }> }) {
  const id = exigirUuid((await params).id);
  const evento = await buscar<Evento>(`/eventos/${id}`);
  if (evento.status !== 'ATIVO') redirect(`/organizador/eventos/${id}`);
  return (
    <Pagina titulo={`Editar: ${evento.nome}`} trilha={{ nomes: { [`/organizador/eventos/${evento.id}`]: evento.nome }, rotulo: 'Editar' }}>
      <FormEvento
        acao={atualizarEvento.bind(null, id)}
        enviar="Salvar alterações"
        inicial={{
          nome: evento.nome,
          descricao: evento.descricao ?? '',
          data: paraInputDataHora(evento.data),
          municipioId: String(evento.municipioId),
          cidadeRotulo: `${evento.cidade}, ${evento.uf}`,
          bairro: evento.bairro ?? undefined,
          endereco: evento.endereco ?? '',
          convidadosEstimados: evento.convidadosEstimados?.toString() ?? '',
        }}
      />
    </Pagina>
  );
}
