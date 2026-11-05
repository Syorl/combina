import { Pagina } from '@/components/layout/pagina';
import { Vazio } from '@/components/ui/blocos';
import { normalizarPeriodoMetricas, PainelMetricasAdmin } from '@/features/admin/painel-metricas';
import { chamarApi } from '@/lib/api';
import type { MetricasAdmin } from '@/types/dominio';

export const metadata = { title: 'Métricas da plataforma' };

export default async function PaginaMetricasAdmin({
  searchParams,
}: {
  searchParams: Promise<{ periodo?: string }>;
}) {
  const { periodo: periodoBruto } = await searchParams;
  const periodo = normalizarPeriodoMetricas(periodoBruto);
  const res = await chamarApi<MetricasAdmin>('/admin/metricas', { query: { periodo } });
  const metricas = res.ok ? res.dados : null;

  return (
    <Pagina titulo="Métricas">
      {metricas ? (
        <PainelMetricasAdmin metricas={metricas} rotaBase="/admin/metricas" />
      ) : (
        <Vazio icone="grafico">Não foi possível carregar as métricas da plataforma agora.</Vazio>
      )}
    </Pagina>
  );
}
