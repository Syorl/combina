import { notFound } from 'next/navigation';
import { Pagina } from '@/components/layout/pagina';
import { AbasEvento, contextoEvento } from '@/features/eventos/contexto';
import { atualizarGasto } from '@/features/orcamento/actions';
import { FormGasto } from '@/features/orcamento/formularios';
import { paraCampoBRL, paraInputData } from '@/lib/formatar';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { GastoManual } from '@/types/dominio';

export default async function EditarGasto({ params }: { params: Promise<{ id: string; gastoId: string }> }) {
  const { id, gastoId: gastoBruto } = await params;
  const evento = await contextoEvento(id);
  if (!evento.souDono) notFound();
  const gastoId = exigirUuid(gastoBruto);
  // A API não tem GET por id: o gasto precisa estar entre os do evento.
  const gasto = (await buscar<GastoManual[]>(`/eventos/${evento.id}/gastos`)).find((g) => g.id === gastoId);
  if (!gasto) notFound();
  return (
    <Pagina titulo="Editar gasto">
      <AbasEvento evento={evento} atual="orcamento" />
      <FormGasto
        acao={atualizarGasto.bind(null, evento.id, gastoId)}
        enviar="Salvar alterações"
        inicial={{ descricao: gasto.descricao, categoria: gasto.categoria, valor: paraCampoBRL(gasto.valor), data: paraInputData(gasto.data) }}
      />
    </Pagina>
  );
}
