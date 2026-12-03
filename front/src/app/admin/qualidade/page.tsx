import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Paginacao, Secao, Selo, Vazio, lerPagina } from '@/components/ui/blocos';
import { ALERTAS_QUALIDADE, ORDENS_QUALIDADE, type AlertaQualidade, type FornecedorQualidade, type RespostaMeta } from '@/features/admin/tipos-gestao';
import { formatarMinutos } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';

export const metadata = { title: 'Qualidade dos fornecedores · Admin' };

const chip = (ativo: boolean) =>
  `inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-bold transition focus-visible:outline-2 focus-visible:outline-combina-primary ${ativo ? 'border-combina-primary bg-combina-primary text-combina-on-primary' : 'border-combina-border-focus bg-combina-surface text-combina-dark hover:border-combina-dark'}`;

export default async function Qualidade({ searchParams }: { searchParams: Promise<{ alerta?: string; ordem?: string; pagina?: string }> }) {
  const f = await searchParams;
  const alerta = f.alerta === 'true' || (f.alerta && f.alerta in ALERTAS_QUALIDADE) ? f.alerta : undefined;
  const ordem = f.ordem && f.ordem in ORDENS_QUALIDADE ? f.ordem : 'alertas';
  const pagina = lerPagina(f.pagina);
  const r = await buscar<RespostaMeta<FornecedorQualidade>>('/admin/fornecedores/qualidade', { query: { alerta, ordem, pagina, porPagina: 12 } });
  const href = (novo: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries({ alerta, ordem: ordem === 'alertas' ? undefined : ordem, ...novo })) if (v) q.set(k, v);
    const s = q.toString();
    return `/admin/qualidade${s ? `?${s}` : ''}`;
  };

  return (
    <Pagina titulo="Qualidade" descricao="Nota, resposta, cancelamentos e inatividade de cada fornecedor. Os alertas apontam quem precisa de atenção.">
      <nav aria-label="Filtrar por alerta" className="flex flex-wrap gap-2">
        <Link href={href({ alerta: undefined, pagina: undefined })} aria-current={!alerta ? 'page' : undefined} className={chip(!alerta)}>Todos</Link>
        <Link href={href({ alerta: 'true', pagina: undefined })} aria-current={alerta === 'true' ? 'page' : undefined} className={chip(alerta === 'true')}>Com algum alerta</Link>
        {(Object.entries(ALERTAS_QUALIDADE) as Array<[AlertaQualidade, string]>).map(([k, rotulo]) => (
          <Link key={k} href={href({ alerta: k, pagina: undefined })} aria-current={alerta === k ? 'page' : undefined} className={chip(alerta === k)}>{rotulo}</Link>
        ))}
      </nav>
      <nav aria-label="Ordenar por" className="flex flex-wrap items-center gap-2 text-sm">
        <span className="font-semibold text-combina-text-muted">Ordenar:</span>
        {Object.entries(ORDENS_QUALIDADE).map(([k, rotulo]) => (
          <Link key={k} href={href({ ordem: k === 'alertas' ? undefined : k, pagina: undefined })} aria-current={k === ordem ? 'page' : undefined} className={`rounded-full px-3 py-2 font-semibold ${k === ordem ? 'bg-combina-primary-light text-combina-primary-dark' : 'text-combina-text-subtle hover:text-combina-dark'}`}>{rotulo}</Link>
        ))}
      </nav>

      {r.dados.length === 0 ? (
        <Vazio icone="loja">Nenhum fornecedor neste filtro.</Vazio>
      ) : (
        <ul className="flex flex-col gap-3">
          {r.dados.map((q) => (
            <li key={q.perfilId}>
              <Secao titulo={q.nomeComercial} descricao={`${q.cidade}/${q.uf}`} acao={<Link href={`/admin/fornecedores/${q.perfilId}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-combina-primary-dark underline underline-offset-2">Abrir ficha</Link>}>
                {q.alertas.length > 0 ? (
                  <ul aria-label="Alertas" className="flex flex-wrap gap-2">
                    {q.alertas.map((a) => (
                      <li key={a}><Selo cor="vermelho">{ALERTAS_QUALIDADE[a] ?? a}</Selo></li>
                    ))}
                  </ul>
                ) : (
                  <Selo cor="verde">Sem alertas</Selo>
                )}
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
                  {[
                    ['Nota', q.notaMedia === null ? 'Sem notas' : `★ ${q.notaMedia.toFixed(1).replace('.', ',')} (${q.totalAvaliacoes})`],
                    ['Respostas', q.pedidosRecebidos === 0 ? 'Sem pedidos' : `${q.taxaResposta}% (${q.pedidosRespondidos}/${q.pedidosRecebidos})`],
                    ['Tempo de resposta', q.pedidosRespondidos === 0 ? '—' : formatarMinutos(q.tempoMedioRespostaMinutos)],
                    ['Cancelamentos', String(q.cancelamentos)],
                    ['Ocorrências', String(q.ocorrencias)],
                    ['Sem atividade', `${q.diasInativo} ${q.diasInativo === 1 ? 'dia' : 'dias'}`],
                  ].map(([k, v]) => (
                    <div key={k} className="flex flex-col">
                      <dt className="text-combina-text-muted">{k}</dt>
                      <dd className="font-bold tabular-nums text-combina-dark">{v}</dd>
                    </div>
                  ))}
                </dl>
              </Secao>
            </li>
          ))}
        </ul>
      )}
      <Paginacao base="/admin/qualidade" pagina={r.meta.pagina} totalPaginas={r.meta.totalPaginas} params={{ alerta, ordem: ordem === 'alertas' ? undefined : ordem }} />
    </Pagina>
  );
}
