import { notFound } from 'next/navigation';
import { Pagina } from '@/components/layout/pagina';
import { atualizarServico } from '@/features/fornecedores/actions';
import { FormServico } from '@/features/fornecedores/formularios';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { Servico } from '@/types/dominio';

export default async function EditarServico({ params }: { params: Promise<{ id: string }> }) {
  const id = exigirUuid((await params).id);
  // A API não tem GET por id: o serviço precisa estar entre os do próprio fornecedor.
  const servico = (await buscar<Servico[]>('/servicos/meus')).find((s) => s.id === id);
  if (!servico) notFound();
  return (
    <Pagina titulo={`Editar: ${servico.titulo}`}>
      <FormServico
        acao={atualizarServico.bind(null, id)}
        enviar="Salvar alterações"
        mostrarAtivo
        inicial={{
          categoria: servico.categoria,
          titulo: servico.titulo,
          descricao: servico.descricao,
          precoBase: servico.precoBase ? servico.precoBase.replace('.', ',') : '',
          ativo: servico.ativo,
        }}
      />
    </Pagina>
  );
}
