import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Secao, classeLink } from '@/components/ui/blocos';
import { SeloExcelencia } from '@/features/avaliacoes/indicadores';
import { formatarMinutos } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { MetricasFornecedor } from '@/types/dominio';

export const metadata = { title: 'Métricas' };

const PERIODOS = [30, 90, 180] as const;

/** Uma barra de 0 a 100%: o número ao lado e a tabela abaixo trazem a mesma informação (a barra só ilustra). */
function Barra({ rotulo, pct, texto }: { rotulo: string; pct: number; texto: string }) {
  const v = Math.max(0, Math.min(100, pct));
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-sm">
        <span className="font-semibold">{rotulo}</span>
        <span className="font-extrabold tabular-nums">{texto}</span>
      </div>
      <div aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-combina-border-light">
        <div className="h-full rounded-full bg-combina-primary" style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}

export default async function Metricas({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const d = Number((await searchParams).dias);
  const dias = (PERIODOS as readonly number[]).includes(d) ? d : 90;
  const m = await buscar<MetricasFornecedor>('/fornecedores/metricas', { query: { dias } });
  const taxa = (n: number) => (n <= 1 ? n * 100 : n); // a API devolve fração (0–1) ou porcentagem; normaliza para 0–100
  const resposta = taxa(m.taxaResposta);
  const conversao = taxa(m.conversaoContratacao);

  const linhas: Array<[string, string]> = [
    ['Visualizações da loja', String(m.visualizacoes)],
    ['Pedidos recebidos', String(m.pedidosRecebidos)],
    ['Taxa de resposta', `${Math.round(resposta)}%`],
    ['Tempo médio de resposta', formatarMinutos(m.tempoMedioRespostaMinutos)],
    ['Conversão em contratação', `${Math.round(conversao)}%`],
    ['Contratações no período', String(m.totalContratacoes)],
    ['Nota média', m.notaMedia === null ? 'Sem avaliações' : m.notaMedia.toFixed(1).replace('.', ',')],
    ['Cancelamentos feitos por você', String(m.cancelamentosPeloFornecedor)],
  ];

  return (
    <Pagina titulo="Métricas" acoes={m.seloExcelencia ? <SeloExcelencia /> : undefined}>
      <nav aria-label="Período" className="flex flex-wrap gap-2">
        {PERIODOS.map((p) => (
          <Link key={p} href={`/fornecedor/metricas?dias=${p}`} aria-current={p === dias ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-bold ${p === dias ? 'border-combina-dark bg-combina-dark text-white' : 'border-combina-border-focus bg-white'}`}>
            Últimos {p} dias
          </Link>
        ))}
      </nav>

      <Secao titulo="Seu desempenho">
        <div className="grid gap-5 md:grid-cols-2">
          <Barra rotulo="Taxa de resposta" pct={resposta} texto={`${Math.round(resposta)}%`} />
          <Barra rotulo="Conversão em contratação" pct={conversao} texto={`${Math.round(conversao)}%`} />
          <Barra rotulo="Nota média (de 5)" pct={((m.notaMedia ?? 0) / 5) * 100} texto={m.notaMedia === null ? '—' : m.notaMedia.toFixed(1).replace('.', ',')} />
        </div>
        <p className="text-xs text-combina-text-muted">Responder rápido e cumprir o combinado aumenta a conversão. O selo de excelência exige média de 4,8 ou mais e nenhum cancelamento seu nos últimos 90 dias.</p>
      </Secao>

      <Secao titulo="Em números">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Métricas dos últimos {dias} dias</caption>
          <tbody>
            {linhas.map(([rotulo, valor]) => (
              <tr key={rotulo} className="border-b border-combina-border-light">
                <th scope="row" className="py-3 pr-3 font-semibold text-combina-text-muted">{rotulo}</th>
                <td className="py-3 text-right font-extrabold tabular-nums">{valor}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Link href="/fornecedor/avaliacoes" className={`${classeLink} inline-flex min-h-11 items-center`}>Ver avaliações recebidas</Link>
      </Secao>
    </Pagina>
  );
}
