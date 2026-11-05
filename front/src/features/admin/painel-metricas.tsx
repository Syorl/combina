import Link from 'next/link';
import { Secao } from '@/components/ui/blocos';
import { CATEGORIAS, formatarBRL } from '@/lib/formatar';
import type { MetricasAdmin, PeriodoMetricasAdmin, PontoSerieAdmin } from '@/types/dominio';

const PERIODOS: Array<{ valor: PeriodoMetricasAdmin; rotulo: string }> = [
  { valor: '30d', rotulo: '30 dias' },
  { valor: '90d', rotulo: '90 dias' },
  { valor: '12m', rotulo: '12 meses' },
];

export function normalizarPeriodoMetricas(valor?: string): PeriodoMetricasAdmin {
  if (valor === '90d' || valor === '12m') return valor;
  return '30d';
}

interface BaldeSerie {
  rotulo: string;
  usuariosNovos: number;
  pedidos: number;
  contratacoes: number;
}

/**
 * Agrupa a série diária em janelas legíveis (30 pontos para 30d, 15 quinzenas/semanas para 90d, 12 meses para 12m)
 * para manter alto data-ink ratio sem ruído visual em telas de 375 px.
 */
function agruparSerie(series: PontoSerieAdmin[], periodo: PeriodoMetricasAdmin): BaldeSerie[] {
  if (series.length === 0) return [];
  if (periodo === '30d') {
    return series.map((p) => ({
      rotulo: p.data.slice(8, 10) + '/' + p.data.slice(5, 7),
      usuariosNovos: p.usuariosNovos,
      pedidos: p.pedidos,
      contratacoes: p.contratacoes,
    }));
  }
  if (periodo === '90d') {
    const grupos: BaldeSerie[] = [];
    const tamanho = 6;
    for (let i = 0; i < series.length; i += tamanho) {
      const fatia = series.slice(i, i + tamanho);
      const primeiro = fatia[0];
      grupos.push({
        rotulo: primeiro.data.slice(8, 10) + '/' + primeiro.data.slice(5, 7),
        usuariosNovos: fatia.reduce((s, x) => s + x.usuariosNovos, 0),
        pedidos: fatia.reduce((s, x) => s + x.pedidos, 0),
        contratacoes: fatia.reduce((s, x) => s + x.contratacoes, 0),
      });
    }
    return grupos;
  }
  // 12m: agrupa por AAAA-MM
  const mapa = new Map<string, BaldeSerie>();
  for (const p of series) {
    const chave = p.data.slice(0, 7);
    const rotulo = p.data.slice(5, 7) + '/' + p.data.slice(2, 4);
    const atual = mapa.get(chave) ?? { rotulo, usuariosNovos: 0, pedidos: 0, contratacoes: 0 };
    atual.usuariosNovos += p.usuariosNovos;
    atual.pedidos += p.pedidos;
    atual.contratacoes += p.contratacoes;
    mapa.set(chave, atual);
  }
  return Array.from(mapa.values());
}

function GraficoSerieCompacto({
  titulo,
  total,
  valores,
  rotuloInicio,
  rotuloFim,
  corBarra,
}: {
  titulo: string;
  total: number;
  valores: number[];
  rotuloInicio: string;
  rotuloFim: string;
  corBarra: string;
}) {
  const maximo = Math.max(...valores, 1);
  const pico = valores.length > 0 ? Math.max(...valores) : 0;
  const largura = 240;
  const altura = 72;
  const n = Math.max(valores.length, 1);
  const passo = largura / n;
  const larguraBarra = Math.max(2, passo - (n > 20 ? 1.5 : 3));

  return (
    <div className="flex flex-col justify-between gap-3 rounded-2xl border border-combina-border-light bg-combina-background p-4">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wide text-combina-text-muted">{titulo}</span>
        <span className="text-xs font-semibold text-combina-text-muted tabular-nums">pico: {pico}</span>
      </div>
      <div className="text-2xl font-extrabold tracking-[-0.5px] text-combina-dark tabular-nums">{total}</div>
      <svg
        viewBox={`0 0 ${largura} ${altura}`}
        role="img"
        aria-label={`Gráfico de evolução: ${titulo}, total de ${total} no período`}
        className="h-20 w-full overflow-visible"
      >
        <line x1={0} y1={0} x2={largura} y2={0} stroke="currentColor" strokeDasharray="2 3" className="text-combina-border-base" strokeWidth={1} />
        <line x1={0} y1={altura} x2={largura} y2={altura} stroke="currentColor" className="text-combina-border-base" strokeWidth={1} />
        {valores.map((v, i) => {
          const h = v === 0 ? 1.5 : Math.max(4, Math.round((v / maximo) * (altura - 4)));
          const x = i * passo + (passo - larguraBarra) / 2;
          const y = altura - h;
          return (
            <rect
              key={i}
              x={x}
              y={y}
              width={larguraBarra}
              height={h}
              rx={1.5}
              className={ v === 0 ? 'fill-combina-border-base' : corBarra }
            />
          );
        })}
      </svg>
      <div className="flex items-center justify-between text-[11px] font-semibold text-combina-text-muted tabular-nums">
        <span>{rotuloInicio}</span>
        <span>{rotuloFim}</span>
      </div>
    </div>
  );
}

export function PainelMetricasAdmin({
  metricas,
  rotaBase = '/painel',
}: {
  metricas: MetricasAdmin;
  rotaBase?: string;
}) {
  const baldes = agruparSerie(metricas.series, metricas.periodo);
  const rotuloInicio = baldes[0]?.rotulo ?? '';
  const rotuloFim = baldes[baldes.length - 1]?.rotulo ?? '';
  const taxaConversao =
    metricas.pedidos > 0 ? `${Math.round((metricas.contratacoes / metricas.pedidos) * 100)}% dos pedidos` : 'Sem pedidos no período';

  const maxCategoria = Math.max(...metricas.topCategorias.map((c) => c.total), 1);
  const totalCategorias = metricas.topCategorias.reduce((s, c) => s + c.total, 0) || 1;
  const maxCidade = Math.max(...metricas.topCidades.map((c) => c.total), 1);

  const cartoesKpi: Array<{
    rotulo: string;
    valor: string | number;
    detalhe: string;
    href?: string;
    alerta?: boolean;
  }> = [
    {
      rotulo: 'Valor em custódia',
      valor: formatarBRL(metricas.valorEmCustodia),
      detalhe: 'Retido até a conclusão dos eventos',
    },
    {
      rotulo: 'Contratações no período',
      valor: metricas.contratacoes,
      detalhe: taxaConversao,
    },
    {
      rotulo: 'Pedidos de orçamento',
      valor: metricas.pedidos,
      detalhe: `Últimos ${metricas.periodoDias} dias`,
    },
    {
      rotulo: 'Novos usuários',
      valor: metricas.usuariosNovos,
      detalhe: `Cadastros em ${metricas.periodoDias} dias`,
      href: '/admin/usuarios',
    },
    {
      rotulo: 'Fornecedores ativos',
      valor: metricas.fornecedoresAtivos,
      detalhe: `${metricas.fornecedoresPendentes} aguardando aprovação`,
      href: '/admin/fornecedores',
      alerta: metricas.fornecedoresPendentes > 0,
    },
    {
      rotulo: 'Ocorrências abertas',
      valor: metricas.ocorrenciasAbertas,
      detalhe: 'Em mediação pela plataforma',
      href: '/admin/ocorrencias',
      alerta: metricas.ocorrenciasAbertas > 0,
    },
    {
      rotulo: 'Denúncias pendentes',
      valor: metricas.denunciasPendentes,
      detalhe: 'Aguardando análise da moderação',
      href: '/admin/denuncias',
      alerta: metricas.denunciasPendentes > 0,
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <section aria-label="Métricas da plataforma" className="scroll-mt-24 flex flex-col gap-4 rounded-2xl bg-combina-surface p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-extrabold tracking-[-0.3px] text-combina-dark">Métricas da plataforma</h2>
          <div role="group" aria-label="Período das métricas" className="inline-flex rounded-full border border-combina-border-base bg-combina-background p-1">
            {PERIODOS.map((p) => {
              const ativo = metricas.periodo === p.valor;
              return (
                <Link
                  key={p.valor}
                  href={`${rotaBase}?periodo=${p.valor}`}
                  scroll={false}
                  aria-current={ativo ? 'page' : undefined}
                  className={`inline-flex min-h-9 items-center rounded-full px-3.5 py-1 text-xs font-extrabold transition-colors ${
                    ativo
                      ? 'bg-combina-primary text-white shadow-card'
                      : 'text-combina-text-muted hover:text-combina-dark'
                  }`}
                >
                  {p.rotulo}
                </Link>
              );
            })}
          </div>
        </div>

        <ul aria-label="Indicadores principais" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {cartoesKpi.map((c) => {
            const miolo = (
              <>
                <span className="text-xs font-extrabold uppercase tracking-wide text-combina-text-muted">{c.rotulo}</span>
                <span className="text-2xl font-extrabold leading-8 tracking-[-0.5px] text-combina-dark tabular-nums">
                  {c.valor}
                </span>
                <span className={`text-xs font-semibold ${c.alerta ? 'text-combina-warning-text' : 'text-combina-text-muted'}`}>
                  {c.detalhe}
                </span>
              </>
            );
            return (
              <li key={c.rotulo}>
                {c.href ? (
                  <Link
                    href={c.href}
                    className="flex h-full flex-col justify-between gap-1 rounded-2xl border border-combina-border-light bg-combina-background p-4 transition-colors hover:border-combina-primary"
                  >
                    {miolo}
                  </Link>
                ) : (
                  <div className="flex h-full flex-col justify-between gap-1 rounded-2xl border border-combina-border-light bg-combina-background p-4">
                    {miolo}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <Secao titulo="Evolução no período">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <GraficoSerieCompacto
            titulo="Pedidos de orçamento"
            total={metricas.pedidos}
            valores={baldes.map((b) => b.pedidos)}
            rotuloInicio={rotuloInicio}
            rotuloFim={rotuloFim}
            corBarra="fill-combina-primary"
          />
          <GraficoSerieCompacto
            titulo="Contratações"
            total={metricas.contratacoes}
            valores={baldes.map((b) => b.contratacoes)}
            rotuloInicio={rotuloInicio}
            rotuloFim={rotuloFim}
            corBarra="fill-combina-success-text"
          />
          <GraficoSerieCompacto
            titulo="Novos usuários"
            total={metricas.usuariosNovos}
            valores={baldes.map((b) => b.usuariosNovos)}
            rotuloInicio={rotuloInicio}
            rotuloFim={rotuloFim}
            corBarra="fill-combina-info-text"
          />
        </div>
      </Secao>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Secao titulo="Categorias mais procuradas">
          {metricas.topCategorias.length === 0 ? (
            <p className="text-sm text-combina-text-muted">Nenhum serviço registrado ainda.</p>
          ) : (
            <ul aria-label="Categorias mais procuradas" className="flex flex-col gap-3">
              {metricas.topCategorias.map((item) => {
                const larguraPct = Math.max(4, Math.round((item.total / maxCategoria) * 100));
                const fatiaPct = Math.round((item.total / totalCategorias) * 100);
                const nomeCategoria = CATEGORIAS[item.categoria] ?? item.categoria;
                return (
                  <li key={item.categoria} className="flex flex-col gap-1">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-bold text-combina-dark">{nomeCategoria}</span>
                      <span className="text-xs font-bold text-combina-text-muted tabular-nums">
                        {item.total} ({fatiaPct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-combina-background">
                      <div
                        className="h-full rounded-full bg-combina-primary"
                        style={{ width: `${larguraPct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Secao>

        <Secao titulo="Cidades com mais eventos">
          {metricas.topCidades.length === 0 ? (
            <p className="text-sm text-combina-text-muted">Nenhuma cidade com eventos no período.</p>
          ) : (
            <ul aria-label="Cidades com mais eventos" className="flex flex-col gap-3">
              {metricas.topCidades.map((item) => {
                const larguraPct = Math.max(4, Math.round((item.total / maxCidade) * 100));
                const chave = `${item.cidade}/${item.uf}`;
                return (
                  <li key={chave} className="flex flex-col gap-1">
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-bold text-combina-dark">{chave}</span>
                      <span className="text-xs font-bold text-combina-text-muted tabular-nums">
                        {item.total} {item.total === 1 ? 'evento' : 'eventos'}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-combina-background">
                      <div
                        className="h-full rounded-full bg-combina-dark"
                        style={{ width: `${larguraPct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Secao>
      </div>
    </div>
  );
}
