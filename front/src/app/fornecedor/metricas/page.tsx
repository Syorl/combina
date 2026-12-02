import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Secao, classeLink } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { SeloExcelencia } from '@/features/avaliacoes/indicadores';
import { GraficoArea } from '@/features/metricas/grafico-area';
import { DIAS_DOBRO, PERIODOS, preencher, somar, variacao, type Balde, type Periodo } from '@/features/metricas/serie';
import { chamarApi } from '@/lib/api';
import { formatarBRL, formatarMinutos } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { MetricasPainel } from '@/types/dominio';

export const metadata = { title: 'Métricas' };

const brl = (n: number) => formatarBRL(n.toFixed(2));
const brlCurto = (n: number) => (n >= 1000 ? `R$ ${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace('.', ',')} mil` : brl(n));
const inteiro = (n: number) => new Intl.NumberFormat('pt-BR').format(n);

/** Busca o período atual e, à parte, o dobro dele para comparar com o anterior (se falhar, a página segue sem comparação). */
async function carregar(periodo: Periodo) {
  const [m, dobro] = await Promise.all([
    buscar<MetricasPainel>('/fornecedores/me/metricas', { query: { periodo } }),
    chamarApi<MetricasPainel>('/fornecedores/me/metricas', { query: { dias: DIAS_DOBRO[periodo] } }),
  ]);
  const agora = new Date();
  const atual = preencher(m.series, periodo, agora);
  const anterior = dobro.ok && dobro.dados ? somar(preencher(dobro.dados.series, periodo, agora, 1)) : null;
  return { m, atual, anterior };
}

/** Número de destaque com a variação: seta + texto (a cor nunca é o único sinal). */
function Destaque({ rotulo, valor, delta, comparado }: { rotulo: string; valor: string; delta: number | null | undefined; comparado: string }) {
  const sobe = (delta ?? 0) > 0;
  const desce = (delta ?? 0) < 0;
  return (
    <div className="flex flex-col gap-1 rounded-[18px] border border-combina-border-base bg-combina-surface p-5">
      <span className="text-[13px] font-semibold text-combina-text-muted">{rotulo}</span>
      <span className="text-[32px] font-extrabold leading-9 tabular-nums tracking-[-0.6px]">{valor}</span>
      {delta === undefined ? null : delta === null ? (
        <span className="text-[13px] text-combina-text-muted">Sem base no período anterior</span>
      ) : (
        <p className="text-[13px] leading-[18px] text-combina-text-muted">
          <span className={`font-semibold ${sobe ? 'text-combina-success-text' : desce ? 'text-combina-danger-text' : ''}`}>
            <span aria-hidden="true">{sobe ? '▲ ' : desce ? '▼ ' : '= '}</span>
            {delta === 0 ? 'Igual' : `${Math.abs(delta)}% ${sobe ? 'a mais' : 'a menos'}`}
          </span>{' '}
          em relação {comparado}
        </p>
      )}
    </div>
  );
}

interface Meta {
  rotulo: string;
  atual: string;
  alvo: string;
  pct: number;
  feito: boolean;
  dica: string;
}

function metas(m: MetricasPainel): Meta[] {
  const nota = m.notaMedia ?? 0;
  return [
    { rotulo: 'Nota média', atual: m.notaMedia === null ? 'Sem avaliações' : nota.toFixed(1).replace('.', ','), alvo: '4,8 ou mais', pct: (nota / 4.8) * 100, feito: nota >= 4.8, dica: 'Combine tudo por escrito no chat e confirme os detalhes na semana do evento: as notas sobem quando nada surpreende.' },
    { rotulo: 'Taxa de resposta', atual: `${Math.round(m.taxaResposta)}%`, alvo: '90% ou mais', pct: (m.taxaResposta / 90) * 100, feito: m.taxaResposta >= 90, dica: 'Responda todo pedido, nem que seja para recusar com o motivo: pedido sem resposta derruba a taxa.' },
    { rotulo: 'Tempo de resposta', atual: m.pedidosRecebidos === 0 ? 'Sem pedidos' : formatarMinutos(m.tempoMedioRespostaMinutos), alvo: 'até 2 h', pct: m.tempoMedioRespostaMinutos <= 120 ? 100 : (120 / m.tempoMedioRespostaMinutos) * 100, feito: m.pedidosRecebidos > 0 && m.tempoMedioRespostaMinutos <= 120, dica: 'Ative as notificações no celular e responda em menos de 2 h para ganhar o selo.' },
    { rotulo: 'Cancelamentos seus', atual: String(m.cancelamentosPeloFornecedor), alvo: 'nenhum', pct: m.cancelamentosPeloFornecedor === 0 ? 100 : 0, feito: m.cancelamentosPeloFornecedor === 0, dica: 'Bloqueie na agenda os dias em que não pode atender: assim ninguém contrata uma data que você teria de cancelar.' },
    { rotulo: 'Contratações', atual: String(m.totalContratacoes), alvo: '10 ou mais', pct: (m.totalContratacoes / 10) * 100, feito: m.totalContratacoes >= 10, dica: 'Pacotes com preço "a partir de" claro convertem mais: cadastre de 2 a 4 opções na sua loja.' },
  ];
}

export default async function Metricas({ searchParams }: { searchParams: Promise<{ periodo?: string }> }) {
  const pedido = (await searchParams).periodo;
  const periodo: Periodo = PERIODOS.some(([p]) => p === pedido) ? (pedido as Periodo) : '30d';
  const comparado = PERIODOS.find(([p]) => p === periodo)![2];
  const { m, atual, anterior } = await carregar(periodo);
  const lista = metas(m);
  const faltam = lista.filter((x) => !x.feito);

  const graficos: Array<[string, keyof Omit<Balde, 'chave' | 'rotulo'>, (n: number) => string, (n: number) => string]> = [
    ['Visitas à loja', 'visitas', inteiro, inteiro],
    ['Pedidos recebidos', 'pedidos', inteiro, inteiro],
    ['Faturamento', 'faturamento', brl, brlCurto],
  ];

  return (
    <Pagina titulo="Métricas" acoes={m.seloExcelencia ? <SeloExcelencia /> : undefined}>
      <nav aria-label="Período" className="flex w-fit gap-1 rounded-full border border-combina-border-base bg-combina-surface p-1">
        {PERIODOS.map(([p, rotulo]) => (
          <Link
            key={p}
            href={`/fornecedor/metricas?periodo=${p}`}
            aria-current={p === periodo ? 'page' : undefined}
            className={`inline-flex min-h-11 items-center rounded-full px-5 text-sm font-bold transition-colors ${p === periodo ? 'bg-combina-primary text-combina-on-primary' : 'text-combina-text-subtle hover:bg-combina-background'}`}
          >
            {rotulo}
          </Link>
        ))}
      </nav>

      <section aria-label="Resumo do período" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Destaque rotulo="Visitas à loja" valor={inteiro(m.visitas)} delta={anterior ? variacao(m.visitas, anterior.visitas) : undefined} comparado={comparado} />
        <Destaque rotulo="Pedidos recebidos" valor={inteiro(m.pedidosRecebidos)} delta={anterior ? variacao(m.pedidosRecebidos, anterior.pedidos) : undefined} comparado={comparado} />
        <Destaque rotulo="Propostas aceitas" valor={inteiro(m.propostasAceitas)} delta={anterior ? variacao(m.propostasAceitas, anterior.propostasAceitas) : undefined} comparado={comparado} />
        <Destaque rotulo="Faturamento" valor={brl(Number(m.faturamento))} delta={anterior ? variacao(Number(m.faturamento), anterior.faturamento) : undefined} comparado={comparado} />
      </section>

      <section aria-label="Ao longo do período" className="grid gap-3 lg:grid-cols-3">
        {graficos.map(([titulo, campo, fmt, fmtCurto]) => {
          const valores = atual.map((b) => b[campo]);
          return (
            <GraficoArea
              key={campo}
              titulo={titulo}
              total={fmtCurto(valores.reduce((a, b) => a + b, 0))}
              valores={valores}
              rotulos={atual.map((b) => b.rotulo)}
              textos={valores.map(fmt)}
              maxTexto={fmtCurto(Math.max(...valores))}
            />
          );
        })}
      </section>

      <Secao titulo={m.seloExcelencia ? 'Você tem o selo de excelência' : `Rumo ao selo de excelência: ${lista.length - faltam.length} de ${lista.length}`}>
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {lista.map((x) => (
            <li key={x.rotulo} className="flex flex-col gap-2 rounded-2xl bg-combina-background p-4">
              <div className="flex items-start justify-between gap-2">
                <span className="text-sm font-bold">{x.rotulo}</span>
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${x.feito ? 'bg-combina-success-bg text-combina-success-text' : 'bg-combina-warning-bg text-combina-warning-text'}`}>
                  {x.feito ? <Icone nome="check" tamanho={12} aria-hidden="true" /> : null}
                  {x.feito ? 'Feito' : 'Falta'}
                </span>
              </div>
              <span className="font-display text-2xl font-bold tabular-nums">{x.atual}</span>
              <span aria-hidden="true" className="block h-2 overflow-hidden rounded-full bg-combina-border-base">
                <span className={`block h-full rounded-full ${x.feito ? 'bg-combina-success-text' : 'bg-combina-primary'}`} style={{ width: `${Math.max(4, Math.min(100, x.pct))}%` }} />
              </span>
              <span className="text-xs text-combina-text-muted">Meta: {x.alvo}</span>
              {!x.feito ? <p className="text-[13px] leading-[18px] text-combina-text-subtle">{x.dica}</p> : null}
            </li>
          ))}
        </ul>
      </Secao>

      <details className="rounded-[18px] border border-combina-border-base bg-combina-surface p-5">
        <summary className="min-h-11 cursor-pointer content-center font-bold">Ver os números em tabela</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[480px] text-left text-sm tabular-nums">
            <caption className="sr-only">Visitas, pedidos, propostas aceitas e faturamento por {periodo === '12m' ? 'mês' : 'dia'}</caption>
            <thead>
              <tr className="border-b border-combina-border-base text-xs text-combina-text-muted">
                <th scope="col" className="py-2 pr-3">{periodo === '12m' ? 'Mês' : 'Dia'}</th>
                <th scope="col" className="py-2 pr-3 text-right">Visitas</th>
                <th scope="col" className="py-2 pr-3 text-right">Pedidos</th>
                <th scope="col" className="py-2 pr-3 text-right">Aceitas</th>
                <th scope="col" className="py-2 text-right">Faturamento</th>
              </tr>
            </thead>
            <tbody>
              {[...atual].reverse().filter((b) => b.visitas || b.pedidos || b.propostasAceitas || b.faturamento).map((b) => (
                <tr key={b.chave} className="border-b border-combina-border-light">
                  <th scope="row" className="py-2 pr-3 font-semibold">{b.rotulo}</th>
                  <td className="py-2 pr-3 text-right">{b.visitas}</td>
                  <td className="py-2 pr-3 text-right">{b.pedidos}</td>
                  <td className="py-2 pr-3 text-right">{b.propostasAceitas}</td>
                  <td className="py-2 text-right">{brl(b.faturamento)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-combina-text-muted">Só aparecem os {periodo === '12m' ? 'meses' : 'dias'} com movimento.</p>
        </div>
      </details>

      <Link href="/fornecedor/avaliacoes" className={`${classeLink} inline-flex min-h-11 items-center self-start`}>Ver avaliações recebidas</Link>
    </Pagina>
  );
}
