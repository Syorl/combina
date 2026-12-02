import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Pagina } from '@/components/layout/pagina';
import { exigirUsuario } from '@/lib/servidor';
import { buscarGrupoAgora, buscarResumoReembolsoAgora } from '@/features/agora/actions';
import { PainelGrupoAoVivo } from '@/features/agora/painel-grupo-ao-vivo';

interface Props {
  params: Promise<{ id: string }>;
}

export const metadata: Metadata = {
  title: 'Painel do Grupo | Combina Agora',
};

export default async function PaginaGrupoOrganizador({ params }: Props) {
  await exigirUsuario('ORGANIZADOR');
  const { id } = await params;

  const grupo = await buscarGrupoAgora(id);
  // Grupo inexistente ou de outra pessoa: 404 (nunca um grupo de exemplo no lugar).
  if (!grupo) notFound();
  const resumo = grupo.empresa ? await buscarResumoReembolsoAgora(id) : null;

  return (
    <Pagina
      titulo={grupo.titulo}
      descricao="Acompanhe os votos, presenças, divisão da conta e resumo para reembolso."
    >
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-2 text-xs font-semibold text-combina-text-muted print:hidden">
          <Link href="/organizador/eventos" className="hover:underline">
            ← Meus Eventos
          </Link>
          <span>/</span>
          <span>Combina Agora</span>
        </div>

        <PainelGrupoAoVivo
          grupoInicial={grupo}
          resumoReembolsoInicial={resumo}
        />
      </div>
    </Pagina>
  );
}
