import type { Metadata } from 'next';
import { Pagina } from '@/components/layout/pagina';
import { exigirUsuario } from '@/lib/servidor';
import { FormCriarGrupo } from '@/features/agora/form-criar-grupo';

export const metadata: Metadata = {
  title: 'Novo Link da Galera | Combina Agora',
};

interface Props {
  searchParams: Promise<{ pedidoId?: string; chamadoId?: string }>;
}

export default async function PaginaNovoGrupoAgora({ searchParams }: Props) {
  await exigirUsuario('ORGANIZADOR');
  const sp = await searchParams;

  return (
    <Pagina
      titulo="Criar Link da Galera"
      descricao="Junte os amigos ou colegas de trabalho para votar e confirmar presença rapidinho."
    >
      <div className="mx-auto max-w-xl">
        <FormCriarGrupo pedidoId={sp.pedidoId} chamadoId={sp.chamadoId} />
      </div>
    </Pagina>
  );
}
