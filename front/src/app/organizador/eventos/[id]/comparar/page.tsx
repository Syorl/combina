import Link from 'next/link';
import { LogoFornecedor } from '@/components/ui/logo-fornecedor';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Selo, Vazio, classeBotao, classeLink } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { SeloNota } from '@/components/ui/selo-nota';
import { SelosConfianca } from '@/components/ui/selos-confianca';
import { AbasEvento, contextoEvento } from '@/features/eventos/contexto';
import { aceitarProposta } from '@/features/solicitacoes/actions';
import { chamarApi } from '@/lib/api';
import { ehUuid, formatarBRL, formatarData } from '@/lib/formatar';
import type { Evento, FornecedorPublico, Pagina as PaginaApi, PropostaComparada, Solicitacao } from '@/types/dominio';

export const metadata = { title: 'Comparar propostas' };

const dinheiro = (n: number) => formatarBRL(n.toFixed(2));

/** Distância em linha reta entre os centros dos municípios (a API nunca expõe o endereço do fornecedor). */
function distanciaKm(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number {
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

function rotuloTempo(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60_000));
  if (min < 60) return `${min} min`;
  const h = Math.round(min / 60);
  if (h < 48) return `${h} h`;
  return `${Math.round(h / 24)} dias`;
}

interface Extra {
  verificado: boolean;
  respondeRapido: boolean;
  distancia: string | null;
  respondeuEm: string | null;
  venceEmDias: number;
  comboId: string | null;
}

/** Dados que a rota de comparação não traz (selo, distância, tempo de resposta), lidos de rotas já existentes; falhas viram "—". */
async function complementos(eventoId: string, propostas: PropostaComparada[]): Promise<Map<string, Extra>> {
  const [evento, solicitacoes, ...fornecedores] = await Promise.all([
    chamarApi<Evento>(`/eventos/${eventoId}`),
    chamarApi<PaginaApi<Solicitacao>>('/solicitacoes/enviadas', { query: { eventoId, porPagina: 50 } }),
    ...propostas.map((p) => chamarApi<FornecedorPublico>(`/fornecedores/${p.fornecedor.id}`)),
  ]);
  const local = evento.dados ? await chamarApi<{ latitude: number; longitude: number }>(`/localidades/${evento.dados.municipioId}`) : null;
  const origem = local?.ok ? local.dados : null;

  const mapa = new Map<string, Extra>();
  const agora = Date.now();
  propostas.forEach((p, i) => {
    const f = fornecedores[i]?.dados ?? null;
    const s = solicitacoes.dados?.dados.find((x) => x.id === p.solicitacaoId);
    const enviada = s?.propostas.find((x) => x.id === p.id);
    let distancia: string | null = null;
    if (origem && f) {
      const km = distanciaKm(origem, f);
      distancia = km < 1 ? 'Na cidade do evento' : `${km < 10 ? km.toFixed(1).replace('.', ',') : Math.round(km)} km do evento`;
    }
    mapa.set(p.id, {
      verificado: Boolean(f?.verificado),
      respondeRapido: Boolean(f?.respondeRapido),
      distancia,
      comboId: s?.comboId ?? null,
      venceEmDias: Math.ceil((new Date(p.validaAte).getTime() - agora) / 86_400_000),
      respondeuEm: s && enviada ? rotuloTempo(new Date(enviada.criadoEm).getTime() - new Date(s.criadoEm).getTime()) : null,
    });
  });
  return mapa;
}

const ListaItens = ({ itens, vazio }: { itens: string[]; vazio: string }) =>
  itens.length ? (
    <ul className="flex flex-col gap-1">
      {itens.map((i) => (
        <li key={i} className="flex gap-2">
          <Icone nome="check" tamanho={16} className="mt-0.5 shrink-0 text-combina-success-text" aria-hidden="true" />
          <span>{i}</span>
        </li>
      ))}
    </ul>
  ) : (
    <span className="text-combina-text-muted">{vazio}</span>
  );

/**
 * Comparador de 2 a 4 propostas do evento. Uma tabela de verdade (leitores de tela leem "critério × fornecedor"),
 * desenhada como colunas-cartão: no computador ficam lado a lado; no celular a coluna de critérios fica presa à esquerda
 * e os cartões deslizam com scroll-snap, um por vez.
 */
export default async function Comparar({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ids?: string | string[] }> }) {
  const evento = await contextoEvento((await params).id);
  const bruto = (await searchParams).ids;
  const ids = [...new Set((Array.isArray(bruto) ? bruto : [bruto ?? '']).flatMap((v) => v.split(',')).map((v) => v.trim()).filter(ehUuid))];

  let propostas: PropostaComparada[] = [];
  let erro: string | null = null;
  if (ids.length < 2 || ids.length > 4) {
    erro = 'Escolha de 2 a 4 propostas para comparar.';
  } else {
    const r = await chamarApi<PropostaComparada[]>(`/eventos/${evento.id}/propostas/comparar`, { query: { ids: ids.join(',') } });
    if (r.ok && r.dados) propostas = r.dados;
    else erro = r.status === 400 || r.status === 404 ? 'Não foi possível comparar: as propostas precisam estar em aberto (sem resposta sua) e ser deste evento.' : (r.erro ?? 'Não foi possível comparar agora.');
  }

  if (erro) {
    return (
      <Pagina titulo="Comparar propostas" trilha={{ nomes: { [`/organizador/eventos/${evento.id}`]: evento.nome }, rotulo: 'Comparar' }}>
        <AbasEvento evento={evento} atual="resumo" />
        <Vazio icone="alerta" acao={<Link href={`/organizador/eventos/${evento.id}`} className={classeBotao}>Escolher propostas</Link>}>{erro}</Vazio>
      </Pagina>
    );
  }

  const extras = await complementos(evento.id, propostas);
  // Combina Combo (f9-14): propostas de um mesmo combo somam um total só.
  const combos = new Map<string, PropostaComparada[]>();
  for (const p of propostas) {
    const c = extras.get(p.id)?.comboId;
    if (c) combos.set(c, [...(combos.get(c) ?? []), p]);
  }
  const totaisCombo = [...combos.entries()].filter(([, ps]) => ps.length > 1);
  const menor = Math.min(...propostas.map((p) => p.valorTotal));
  const notas = propostas.map((p) => p.fornecedor.notaMedia).filter((n): n is number => n !== null);
  const melhorNota = notas.length ? Math.max(...notas) : null;
  // Só destaca quando há diferença de verdade (empate entre todos não ajuda a decidir).
  const destacaPreco = propostas.some((p) => p.valorTotal !== menor);
  const destacaNota = melhorNota !== null && (notas.length < propostas.length || notas.some((n) => n !== melhorNota));
  const ehMenor = (p: PropostaComparada) => destacaPreco && p.valorTotal === menor;
  const ehMelhorNota = (p: PropostaComparada) => destacaNota && p.fornecedor.notaMedia === melhorNota;
  const linhas: Array<[string, (p: PropostaComparada) => React.ReactNode]> = [
    ['Valor total', (p) => (
      <div className="flex flex-col gap-1">
        <strong className="text-[22px] font-extrabold leading-7 tracking-[-0.3px]">{dinheiro(p.valorTotal)}</strong>
        {ehMenor(p) ? <span><Selo cor="verde">Menor preço</Selo></span> : destacaPreco ? <span className="text-xs text-combina-text-muted">+ {dinheiro(p.valorTotal - menor)} que a mais barata</span> : null}
      </div>
    )],
    ['Sinal para reservar', (p) => <><strong>{dinheiro(p.valorSinal)}</strong> <span className="text-combina-text-muted">({p.percentualSinal}%)</span></>],
    ['Saldo', (p) => `${dinheiro(p.saldoRestante)}${p.dataVencimentoSaldo ? `, até ${formatarData(p.dataVencimentoSaldo, false)}` : ''}`],
    ['O que inclui', (p) => <ListaItens itens={p.itensInclusos} vazio="Não detalhado" />],
    ['Não inclui', (p) => (p.itensNaoInclusos.length ? <span className="text-combina-text-subtle">{p.itensNaoInclusos.join('; ')}</span> : <span className="text-combina-text-muted">Nada informado</span>)],
    ['Válida até', (p) => {
      const dias = extras.get(p.id)?.venceEmDias ?? 99;
      return (
        <span className="flex flex-col gap-1">
          {formatarData(p.validaAte, false)}
          {dias <= 2 ? <span><Selo cor="amarelo">{dias <= 0 ? 'Vence hoje' : dias === 1 ? 'Vence amanhã' : 'Vence em 2 dias'}</Selo></span> : null}
        </span>
      );
    }],
    ['Distância', (p) => extras.get(p.id)?.distancia ?? <span className="text-combina-text-muted">—</span>],
    ['Respondeu em', (p) => extras.get(p.id)?.respondeuEm ?? <span className="text-combina-text-muted">—</span>],
    ['Na data do evento', (p) => p.fornecedor.disponibilidadeNaData],
    ['Avaliação', (p) => (
      <div className="flex flex-col gap-1">
        <div>
          <SeloNota
            media={p.fornecedor.notaMedia}
            total={p.fornecedor.totalAvaliacoes}
            modo="padrao"
          />
        </div>
        {ehMelhorNota(p) ? <span><Selo cor="terracota">Melhor nota</Selo></span> : null}
      </div>
    )],
    ['Cancelamentos em 90 dias', (p) => (p.fornecedor.cancelamentos90Dias === 0 ? 'Nenhum' : <span className="font-bold text-combina-danger-text">{p.fornecedor.cancelamentos90Dias}</span>)],
    ['Política de cancelamento', (p) => <span className="text-combina-text-subtle">{p.politicaCancelamento}</span>],
  ];

  // Colunas-cartão: cada célula da coluna é um pedaço do mesmo cartão (fundo, laterais e cantos só no topo e na base).
  const coluna = (p: PropostaComparada) =>
    `bg-combina-surface px-4 border-x ${ehMenor(p) || ehMelhorNota(p) ? 'border-combina-primary/35' : 'border-combina-border-base'}`;
  // Critérios: presos à esquerda no deslize; o fundo (e a sombra sólida, que tapa a margem de 16 px e o vão de 12 px) cobre os cartões que passam por baixo.
  const criterio = 'sticky left-0 z-10 shadow-[-16px_0_0_var(--color-combina-background),12px_0_0_var(--color-combina-background)] w-[104px] min-w-[104px] bg-combina-background pr-3 align-top text-[13px] font-semibold leading-[18px] text-combina-text-muted md:w-40 md:min-w-40';

  return (
    <Pagina titulo="Comparar propostas" trilha={{ nomes: { [`/organizador/eventos/${evento.id}`]: evento.nome }, rotulo: 'Comparar' }}>
      <AbasEvento evento={evento} atual="resumo" />
      <p className="max-w-prose text-[15px] leading-[22px] text-combina-text-subtle">
        {propostas.length} propostas para <strong className="text-combina-dark">{evento.nome}</strong>. Aceitar uma pré-reserva a data por 48 horas para você pagar o sinal; as outras continuam abertas até vencerem.
      </p>
      <p className="text-sm text-combina-text-muted md:hidden" aria-hidden="true">Deslize os cartões para o lado; os critérios ficam fixos.</p>

      <div className="comparador -mx-4 overflow-x-auto overscroll-x-contain px-4 pb-2 md:mx-0 md:px-0" tabIndex={0} role="region" aria-label="Propostas lado a lado">
        {totaisCombo.length > 0 ? (
          <ul aria-label="Totais dos combos" className="mb-3 flex flex-col gap-2 px-3 md:px-0">
            {totaisCombo.map(([comboId, ps]) => (
              <li key={comboId} data-testid="total-combo" className="flex flex-wrap items-baseline justify-between gap-2 rounded-2xl bg-combina-primary-light px-4 py-3 text-combina-primary-dark">
                <span className="text-sm font-bold">Combo: {ps.map((p) => p.fornecedor.nomeComercial).join(' + ')}</span>
                <span className="text-lg font-extrabold tabular-nums">Total do combo {dinheiro(ps.reduce((t, p) => t + p.valorTotal, 0))}</span>
              </li>
            ))}
          </ul>
        ) : null}
        <table className="w-max min-w-full border-separate border-spacing-x-3 border-spacing-y-0 text-left text-sm leading-5 md:w-full md:table-fixed">
          <caption className="sr-only">Comparação das propostas recebidas para {evento.nome}</caption>
          <thead>
            <tr>
              <td className={criterio} />
              {propostas.map((p) => {
                const ex = extras.get(p.id);
                return (
                  <th key={p.id} scope="col" className={`comparador-cartao ${coluna(p)} rounded-t-2xl border-t pb-3 pt-4 align-top font-normal`}>
                    <div className="flex items-start gap-3">
                      <LogoFornecedor logoUrl={p.fornecedor.fotoUrl} categoria={p.fornecedor.categoria} tamanho="size-12 shrink-0" />
                      <div className="flex min-w-0 flex-col gap-1">
                        <span className="text-[17px] font-extrabold leading-[22px] text-combina-dark">{p.fornecedor.nomeComercial}</span>
                        <span className="text-xs text-combina-text-muted">{p.fornecedor.cidade}/{p.fornecedor.uf}</span>
                        <div>
                          <SeloNota
                            media={p.fornecedor.notaMedia}
                            total={p.fornecedor.totalAvaliacoes}
                            modo="compacto"
                          />
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 flex min-h-6 flex-wrap gap-1.5">
                      <SelosConfianca verificado={ex?.verificado} respondeRapido={ex?.respondeRapido} />
                      {ehMenor(p) ? <Selo cor="verde">Menor preço</Selo> : null}
                      {ehMelhorNota(p) ? <Selo cor="terracota">Melhor nota</Selo> : null}
                      {extras.get(p.id)?.comboId ? <Selo cor="azul">Combo</Selo> : null}
                    </div>
                    <Link href={`/organizador/marketplace/${p.fornecedor.id}`} className={`${classeLink} mt-1 inline-flex min-h-11 items-center text-xs`}>Ver loja</Link>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {linhas.map(([rotulo, celula]) => (
              <tr key={rotulo}>
                <th scope="row" className={`${criterio} border-t border-combina-border-base py-3`}>{rotulo}</th>
                {propostas.map((p) => (
                  <td key={p.id} className={`${coluna(p)} align-top`}>
                    <div className="border-t border-combina-border-light py-3">{celula(p)}</div>
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row" className={`${criterio} border-t border-combina-border-base py-3`}><span className="sr-only">Decisão</span></th>
              {propostas.map((p) => (
                <td key={p.id} className={`${coluna(p)} rounded-b-2xl border-b pb-4 align-top`}>
                  <div className="flex flex-col gap-1 border-t border-combina-border-light pt-4">
                    <AcaoConfirmada
                      acao={aceitarProposta.bind(null, p.id)}
                      rotulo="Aceitar proposta"
                      confirmacao={`Aceitar a proposta de ${p.fornecedor.nomeComercial} (${dinheiro(p.valorTotal)})? A data fica pré-reservada por 48 horas para você pagar o sinal de ${dinheiro(p.valorSinal)}. Pagamento simulado.`}
                    />
                    <Link href={`/organizador/solicitacoes/${p.solicitacaoId}`} className={`${classeLink} inline-flex min-h-11 items-center text-xs`}>Conversar antes de decidir</Link>
                  </div>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <Link href={`/organizador/eventos/${evento.id}`} className={`${classeLink} inline-flex min-h-11 items-center self-start`}>Voltar ao evento</Link>
    </Pagina>
  );
}
