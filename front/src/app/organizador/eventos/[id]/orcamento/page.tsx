import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Dados, Secao, Selo, Vazio, classeLink } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { IlustracaoCategoria } from '@/components/ui/ilustracoes';
import { AbasEvento, contextoEvento } from '@/features/eventos/contexto';
import { criarGasto, definirOrcamento, excluirGasto } from '@/features/orcamento/actions';
import { FormGasto, FormOrcamento } from '@/features/orcamento/formularios';
import { CATEGORIAS, STATUS_CONTRATACAO, ehNegativo, formatarBRL, formatarData, formatarDiaUTC, paraCampoBRL, somarDecimais } from '@/lib/formatar';
import { chamarApi } from '@/lib/api';
import { buscar } from '@/lib/servidor';
import type { Contratacao, GastoManual, Pagina as PaginaApi, ResumoOrcamento } from '@/types/dominio';

const positivo = (v: string) => v.replace(/^-/, '');

const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

/** Anel do teto: fatia usada (gasto/teto). Sem teto, anel tracejado; perto do teto, âmbar; estourado, vermelho. */
function AnelTeto({ usado, temTeto }: { usado: number; temTeto: boolean }) {
  const r = 52;
  const circ = 2 * Math.PI * r;
  const fracao = Math.min(1, Math.max(0, usado));
  const cor = !temTeto ? 'var(--color-combina-border-focus)' : usado > 1 ? 'var(--color-combina-danger-text)' : usado >= 0.85 ? 'var(--color-combina-warning-text)' : 'var(--color-combina-primary)';
  return (
    <svg viewBox="0 0 128 128" className="size-36 shrink-0 md:size-40" role="img" aria-label={temTeto ? `${Math.round(usado * 100)}% do teto usado` : 'Teto não definido'}>
      <circle cx="64" cy="64" r={r} fill="none" stroke="var(--color-combina-border-light)" strokeWidth="12" strokeDasharray={temTeto ? undefined : '6 6'} />
      {temTeto ? (
        <circle cx="64" cy="64" r={r} fill="none" stroke={cor} strokeWidth="12" strokeLinecap="round" strokeDasharray={`${circ * fracao} ${circ}`} transform="rotate(-90 64 64)" className="anim-anel" style={{ ['--circ' as string]: circ }} />
      ) : null}
      <text x="64" y="62" textAnchor="middle" className="fill-combina-dark text-[26px] font-extrabold tabular-nums">{temTeto ? `${Math.round(usado * 100)}%` : '—'}</text>
      <text x="64" y="82" textAnchor="middle" className="fill-combina-text-muted text-[11px] font-semibold">{temTeto ? 'do teto' : 'sem teto'}</text>
    </svg>
  );
}

export default async function Orcamento({ params }: { params: Promise<{ id: string }> }) {
  const evento = await contextoEvento((await params).id);
  if (!evento.souDono) notFound();
  const [resumo, gastos] = await Promise.all([
    buscar<ResumoOrcamento>(`/eventos/${evento.id}/orcamento`),
    buscar<GastoManual[]>(`/eventos/${evento.id}/gastos`),
  ]);
  // Sinal pago e saldo a pagar das contratações deste evento (falha da consulta só esconde o bloco).
  const todas = await chamarApi<PaginaApi<Contratacao>>('/contratacoes', { query: { porPagina: 50 } });
  const contratacoes = (todas.ok ? (todas.dados?.dados ?? []) : []).filter((c) => c.evento.id === evento.id && (c.status === 'ATIVA' || c.status === 'PRE_RESERVADA'));
  const sinalPago = somarDecimais(...contratacoes.filter((c) => c.sinalPagoEm).map((c) => c.valorSinal));
  const saldoAPagar = somarDecimais(...contratacoes.map((c) => (c.status === 'PRE_RESERVADA' ? c.valor : c.saldoPagoEm ? '0' : c.saldoRestante)));
  const estourou = ehNegativo(resumo.saldo);
  const ativo = evento.status === 'ATIVO';

  const inicial: Record<string, string> = { teto: paraCampoBRL(resumo.teto) };
  for (const c of resumo.categorias) if (c.teto) inicial[`teto_${c.categoria}`] = paraCampoBRL(c.teto);

  return (
    <Pagina titulo={`Orçamento: ${evento.nome}`} trilha={{ nomes: { [`/organizador/eventos/${evento.id}`]: evento.nome }, rotulo: 'Orçamento' }}>
      <AbasEvento evento={evento} atual="orcamento" />

      {(() => {
        const teto = num(resumo.teto);
        const gasto = num(resumo.gastoTotal);
        const usado = teto > 0 ? gasto / teto : 0;
        const perto = teto > 0 && usado >= 0.85 && usado <= 1;
        return (
          <section aria-label="Resumo do orçamento" className={`flex flex-col gap-5 rounded-[28px] p-5 shadow-card md:flex-row md:items-center md:gap-8 md:p-7 ${estourou ? 'bg-combina-danger-bg' : 'bg-combina-surface'}`}>
            <AnelTeto usado={usado} temTeto={teto > 0} />
            <div className="flex min-w-0 flex-1 flex-col gap-4">
              {estourou ? (
                <p role="alert" className="flex items-center gap-2 font-extrabold text-combina-danger-text"><Icone nome="alerta" tamanho={18} /> Orçamento estourado em {formatarBRL(positivo(resumo.saldo as string))}.</p>
              ) : perto ? (
                <p role="status" className="flex items-center gap-2 font-extrabold text-combina-warning-text"><Icone nome="alerta" tamanho={18} /> Perto do teto: restam {formatarBRL(resumo.saldo)}.</p>
              ) : null}
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                {([
                  ['Teto', resumo.teto ? formatarBRL(resumo.teto) : 'Não definido', ''],
                  ['Gasto', formatarBRL(resumo.gastoTotal), ''],
                  ['Saldo', resumo.saldo === null ? '—' : formatarBRL(resumo.saldo), estourou ? 'text-combina-danger-text' : 'text-combina-success-text'],
                ] as const).map(([rotulo, valor, cor]) => (
                  <div key={rotulo} className="flex flex-col gap-0.5">
                    <dt className="text-sm text-combina-text-muted">{rotulo}</dt>
                    <dd className={`text-[18px] font-extrabold leading-6 tracking-[-0.4px] tabular-nums sm:text-[22px] md:text-[26px] md:leading-8 ${cor}`}>{valor}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-xs text-combina-text-muted">O gasto soma as contratações ativas (automático) e os gastos que você lança fora da plataforma.</p>
            </div>
          </section>
        );
      })()}

      {resumo.convidados ? (() => {
        const { pessoasConfirmadas, confirmados, estimados } = resumo.convidados;
        const base = pessoasConfirmadas > 0 ? pessoasConfirmadas : (estimados ?? 0);
        const porPessoa = base > 0 ? (num(resumo.gastoTotal) / base).toFixed(2) : null;
        const tetoPorPessoa = base > 0 && num(resumo.teto) > 0 ? (num(resumo.teto) / base).toFixed(2) : null;
        return (
          <Secao
            titulo="Por pessoa"
            descricao={pessoasConfirmadas > 0
              ? 'Calculado com as pessoas confirmadas na lista de convidados (com acompanhantes).'
              : 'Ainda não há confirmações na lista de convidados; usamos a estimativa do evento.'}
            acao={<Link href={`/organizador/eventos/${evento.id}/convidados`} className={classeLink}>Lista de convidados</Link>}
          >
            <Dados
              itens={[
                ['Pessoas confirmadas', `${pessoasConfirmadas} (${confirmados} convite${confirmados === 1 ? '' : 's'})`],
                ['Estimativa do evento', estimados ? `${estimados} pessoas` : 'Não informada'],
                ['Gasto por pessoa', porPessoa ? formatarBRL(porPessoa) : '—'],
                ['Teto por pessoa', tetoPorPessoa ? formatarBRL(tetoPorPessoa) : '—'],
              ]}
            />
          </Secao>
        );
      })() : null}

      {contratacoes.length > 0 ? (
        <Secao titulo="Contratações: sinal e saldo">
          <Dados itens={[['Sinal já pago', formatarBRL(sinalPago)], ['Ainda a pagar', formatarBRL(saldoAPagar)]]} />
          <ul className="flex flex-col divide-y divide-combina-border-light">
            {contratacoes.map((c) => (
              <li key={c.id} className="flex flex-col gap-1 py-3 first:pt-0 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                <Link href={`/organizador/contratacoes/${c.id}`} className="inline-flex min-h-11 items-center gap-2 font-bold hover:underline">
                  {c.perfilFornecedor.nomeComercial} <span className="font-extrabold tabular-nums">{formatarBRL(c.valor)}</span>
                </Link>
                <span className="flex flex-wrap items-center gap-2 text-sm text-combina-text-subtle">
                  <Selo cor={c.status === 'ATIVA' ? 'verde' : 'amarelo'}>{STATUS_CONTRATACAO[c.status]}</Selo>
                  {c.status === 'PRE_RESERVADA'
                    ? `sinal de ${formatarBRL(c.valorSinal)} a pagar${c.preReservaExpiraEm ? ` até ${formatarData(c.preReservaExpiraEm)}` : ''}`
                    : c.saldoPagoEm
                      ? 'sinal e saldo pagos'
                      : `sinal pago · saldo de ${formatarBRL(c.saldoRestante)}${c.saldoVenceEm ? ` até ${formatarData(c.saldoVenceEm, false)}` : ''}`}
                </span>
              </li>
            ))}
          </ul>
        </Secao>
      ) : null}

      {resumo.categorias.length > 0 ? (
        <Secao titulo="Por categoria" descricao="Quanto já foi para cada parte do evento. Com teto, a barra mostra quanto dele foi usado.">
          <ul className="flex flex-col gap-4">
            {(() => {
              const maior = Math.max(1, ...resumo.categorias.map((c) => num(c.gasto)));
              return resumo.categorias.map((c) => {
                const estouroCat = ehNegativo(c.saldo);
                const teto = num(c.teto);
                const fracao = teto > 0 ? num(c.gasto) / teto : num(c.gasto) / maior;
                const cor = estouroCat ? 'bg-combina-danger-text' : teto > 0 && fracao >= 0.85 ? 'bg-combina-warning-text' : teto > 0 ? 'bg-combina-primary' : 'bg-combina-dark';
                return (
                  <li key={c.categoria} className="flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                      <span className="font-bold">{CATEGORIAS[c.categoria]}</span>
                      <span className="tabular-nums text-combina-text-subtle">
                        <strong className="text-combina-dark">{formatarBRL(c.gasto)}</strong>
                        {c.teto ? ` de ${formatarBRL(c.teto)}` : ' (sem teto)'}
                        {estouroCat && c.saldo ? <span className="ml-2 font-bold text-combina-danger-text">estourou {formatarBRL(positivo(c.saldo))}</span> : null}
                      </span>
                    </div>
                    <div aria-hidden="true" className="h-2.5 overflow-hidden rounded-full bg-combina-border-light">
                      <div className={`h-full rounded-full ${cor}`} style={{ width: `${Math.min(100, Math.max(fracao > 0 ? 3 : 0, fracao * 100))}%` }} />
                    </div>
                  </li>
                );
              });
            })()}
          </ul>
        </Secao>
      ) : null}

      <Secao titulo="Gastos lançados" descricao="O que você pagou por fora do Combina, para o orçamento ficar completo.">
        {gastos.length === 0 ? (
          <Vazio icone="carteira">Nenhum gasto lançado fora da plataforma. Lance abaixo o que pagou por fora (convites, lembrancinhas, transporte).</Vazio>
        ) : (
          <ul className="flex flex-col divide-y divide-combina-border-light">
            {gastos.map((g) => (
              <li key={g.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0">
                <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-combina-primary-light p-1.5">
                  <IlustracaoCategoria categoria={g.categoria} className="size-full" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-bold">{g.descricao}</span>
                  <span className="text-sm text-combina-text-muted">{CATEGORIAS[g.categoria]}, {formatarDiaUTC(g.data)}</span>
                </span>
                <span className="text-[17px] font-extrabold tabular-nums">{formatarBRL(g.valor)}</span>
                {ativo ? (
                  <span className="flex w-full items-center gap-3 pl-14 sm:w-auto sm:pl-0">
                    <Link href={`/organizador/eventos/${evento.id}/orcamento/gastos/${g.id}`} className={`${classeLink} inline-flex min-h-11 min-w-11 items-center justify-center px-1.5 text-sm`}>Editar</Link>
                    <AcaoConfirmada acao={excluirGasto.bind(null, evento.id, g.id)} rotulo="Excluir" perigo confirmacao={`Excluir o gasto "${g.descricao}"?`} />
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Secao>

      {ativo ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:gap-6 lg:grid-cols-2 lg:items-start">
          <Secao titulo="Lançar gasto" tom="destaque">
            <FormGasto acao={criarGasto.bind(null, evento.id)} enviar="Lançar gasto" />
          </Secao>
          <Secao titulo="Teto do orçamento" descricao="O total que você quer gastar e, se quiser, um teto por categoria.">
            <FormOrcamento acao={definirOrcamento.bind(null, evento.id)} inicial={inicial} />
          </Secao>
        </div>
      ) : null}
    </Pagina>
  );
}
