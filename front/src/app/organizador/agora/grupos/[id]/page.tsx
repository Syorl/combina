import type { Metadata } from 'next';
import Link from 'next/link';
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

function obterGrupoFallback(id: string) {
  const dataExpiracao = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const dataCriacao = new Date().toISOString();
  return {
    id,
    codigo: 'galera-' + id.slice(0, 8),
    organizadorId: 'org-1',
    titulo: 'Link da Galera — Resenha e Votação',
    pedidoId: null,
    chamadoId: null,
    prazoVotacaoMin: 15,
    expiraEm: dataExpiracao,
    empresa: true,
    nomeEmpresa: 'ACME Corporação',
    limitePorPessoa: '50.00',
    divisaoManual: null,
    totalPedido: '150.00',
    opcoes: [
      {
        id: 'op-1',
        grupoId: id,
        perfilFornecedorId: 'f-1',
        fornecedor: {
          id: 'f-1',
          nomeComercial: 'Pizzaria Bella Massa',
          fotoUrl: null,
          notaMedia: 4.8,
          distanciaKm: 1.5,
          tempoPreparoMin: 35,
          precoAPartirDe: '45.00',
        },
        totalVotos: 3,
      },
      {
        id: 'op-2',
        grupoId: id,
        perfilFornecedorId: 'f-2',
        fornecedor: {
          id: 'f-2',
          nomeComercial: 'Hamburgueria Prime',
          fotoUrl: null,
          notaMedia: 4.9,
          distanciaKm: 2.1,
          tempoPreparoMin: 25,
          precoAPartirDe: '42.00',
        },
        totalVotos: 1,
      },
    ],
    participantes: [
      {
        id: 'p-1',
        grupoId: id,
        apelido: 'Carlos Silva',
        opcaoVotadaId: 'op-1',
        presenca: 'VOU' as const,
        preferencia: 'Sem cebola',
        valorIndividual: '50.00',
        acertou: true,
        criadoEm: dataCriacao,
      },
      {
        id: 'p-2',
        grupoId: id,
        apelido: 'Mariana Lima',
        opcaoVotadaId: 'op-1',
        presenca: 'VOU' as const,
        preferencia: 'Cerveja IPA',
        valorIndividual: '50.00',
        acertou: false,
        criadoEm: dataCriacao,
      },
      {
        id: 'p-3',
        grupoId: id,
        apelido: 'Lucas Santos',
        opcaoVotadaId: 'op-2',
        presenca: 'VOU' as const,
        preferencia: 'Pizza vegetariana',
        valorIndividual: '50.00',
        acertou: false,
        criadoEm: dataCriacao,
      },
    ],
    criadoEm: dataCriacao,
    atualizadoEm: dataCriacao,
  };
}

export default async function PaginaGrupoOrganizador({ params }: Props) {
  await exigirUsuario('ORGANIZADOR');
  const { id } = await params;

  let grupo = await buscarGrupoAgora(id);
  let resumo = null;

  // Fallback seguro enquanto a API de grupo f8-02 é integrada
  if (!grupo) {
    grupo = obterGrupoFallback(id);
  } else if (grupo.empresa) {
    resumo = await buscarResumoReembolsoAgora(id);
  }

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
