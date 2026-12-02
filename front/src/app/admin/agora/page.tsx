import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { buscar, exigirUsuario } from '@/lib/servidor';
import { PainelAoVivo } from '@/features/admin/agora/painel-ao-vivo';
import { PainelMetricas } from '@/features/admin/agora/painel-metricas';
import { PainelQualidade } from '@/features/admin/agora/painel-qualidade';
import { PainelExportar } from '@/features/admin/agora/painel-exportar';
import type {
  PainelAoVivoDados,
  PainelMetricasDados,
  PainelQualidadeDados,
} from '@/features/admin/agora/tipos';

export const metadata = {
  title: 'Combina Agora · Console do Admin',
};

const ABAS = [
  { id: 'ao-vivo', rotulo: 'Ao vivo' },
  { id: 'metricas', rotulo: 'Métricas' },
  { id: 'qualidade', rotulo: 'Qualidade' },
  { id: 'exportar', rotulo: 'Exportação' },
] as const;

type AbaId = (typeof ABAS)[number]['id'];

const chip = (ativo: boolean) =>
  `inline-flex min-h-11 items-center rounded-full border px-5 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-combina-primary ${
    ativo
      ? 'border-combina-primary bg-combina-primary text-combina-on-primary'
      : 'border-combina-border-focus bg-combina-surface text-combina-dark hover:border-combina-dark'
  }`;

export default async function AdminAgoraPage({
  searchParams,
}: {
  searchParams: Promise<{ aba?: string }>;
}) {
  await exigirUsuario('ADMIN');
  const params = await searchParams;
  const abaAtiva: AbaId =
    params.aba && ABAS.some((a) => a.id === params.aba)
      ? (params.aba as AbaId)
      : 'ao-vivo';

  let conteudo = null;

  if (abaAtiva === 'ao-vivo') {
    const dados = await buscar<PainelAoVivoDados>('/admin/agora/ao-vivo');
    conteudo = <PainelAoVivo dadosIniciais={dados} />;
  } else if (abaAtiva === 'metricas') {
    const dados = await buscar<PainelMetricasDados>('/admin/agora/metricas');
    conteudo = <PainelMetricas dados={dados} />;
  } else if (abaAtiva === 'qualidade') {
    const dados = await buscar<PainelQualidadeDados>('/admin/agora/qualidade');
    conteudo = <PainelQualidade dados={dados} />;
  } else if (abaAtiva === 'exportar') {
    conteudo = <PainelExportar />;
  }

  return (
    <Pagina
      titulo="Combina Agora"
      descricao="Monitoramento em tempo real, métricas de demanda, qualidade e moderação de pedidos imediatos."
    >
      <nav aria-label="Abas do painel Combina Agora" className="flex flex-wrap gap-2">
        {ABAS.map((a) => (
          <Link
            key={a.id}
            href={`/admin/agora?aba=${a.id}`}
            aria-current={abaAtiva === a.id ? 'page' : undefined}
            className={chip(abaAtiva === a.id)}
          >
            {a.rotulo}
          </Link>
        ))}
      </nav>

      <div className="mt-4">{conteudo}</div>
    </Pagina>
  );
}
