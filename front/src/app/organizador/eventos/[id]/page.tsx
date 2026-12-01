import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Celebracao } from '@/components/ui/celebracao';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Icone } from '@/components/ui/icones';
import { CaixaMarcar } from '@/components/ui/controles';
import { Dados, Secao, Selo, Vazio, classeBotao, classeBotaoSecundario, classeLink } from '@/components/ui/blocos';
import { BotaoCompartilhar } from '@/components/ui/botao-compartilhar';
import { cancelarEvento } from '@/features/eventos/actions';
import { AbasEvento } from '@/features/eventos/contexto';
import { JornadaEvento } from '@/features/eventos/jornada';
import { CATEGORIAS, STATUS_SOLICITACAO, estaNoPeriodoDiaD, formatarBRL, formatarData } from '@/lib/formatar';
import { buscar, exigirUuid } from '@/lib/servidor';
import { chamarApi } from '@/lib/api';
import type { Contratacao, DashboardEvento, Evento, Pagina as PaginaApi, Solicitacao, Tarefa } from '@/types/dominio';

interface FornecedorSugerido {
  id: string;
  nomeComercial: string;
  cidade: string;
  uf: string;
  logoUrl: string | null;
  capaUrl: string | null;
  notaMedia: number | null;
  totalAvaliacoes: number;
  categorias: string[];
}

interface RecomendacaoEventoResposta {
  mensagem: string;
  categoriasContratadas: string[];
  categoriasFaltando: string[];
  fornecedoresSugeridos: FornecedorSugerido[];
}

export default async function DetalheEvento({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ dataAlterada?: string; criado?: string }> }) {
  const id = exigirUuid((await params).id);
  const sp = await searchParams;
  const dataAlterada = sp.dataAlterada === '1';
  const criado = sp.criado === '1';
  const [evento, solicitacoes, contratacoes, tarefas, recEventoResp] = await Promise.all([
    buscar<Evento>(`/eventos/${id}`),
    buscar<PaginaApi<Solicitacao>>('/solicitacoes/enviadas', { query: { eventoId: id, porPagina: 50 } }),
    buscar<PaginaApi<Contratacao>>('/contratacoes', { query: { porPagina: 50 } }),
    buscar<Tarefa[]>(`/eventos/${id}/tarefas`),
    chamarApi<RecomendacaoEventoResposta>(`/recomendacoes/evento/${id}`),
  ]);
  // Resumo consolidado vindo da API; se falhar, a jornada continua com o que a página já carregou.
  const dashResp = await chamarApi<DashboardEvento>(`/eventos/${id}/dashboard`);
  const dash = dashResp.ok ? dashResp.dados : null;
  const recEvento = recEventoResp.ok ? recEventoResp.dados : null;
  const doEvento = contratacoes.dados.filter((c) => c.eventoId === id);
  const ativo = evento.status === 'ATIVO';
  const noDiaD = estaNoPeriodoDiaD(evento.data);
  const comparaveis = solicitacoes.dados.flatMap((s) => s.propostas.filter((p) => p.status === 'ENVIADA').map((p) => ({ id: p.id, valor: p.valor, fornecedor: s.perfilFornecedor?.nomeComercial ?? 'Fornecedor' })));

  return (
    <Pagina
      titulo={evento.nome}
      descricao={[
        evento.data ? formatarData(evento.data) : 'Data a definir',
        `${evento.bairro ? `${evento.bairro}, ` : ''}${evento.cidade}/${evento.uf}`,
        evento.convidadosEstimados ? `${evento.convidadosEstimados} convidados` : null,
      ].filter(Boolean).join(', ')}
      acoes={ativo ? (
        <>
          <BotaoCompartilhar titulo={evento.nome} texto={`Confira o evento ${evento.nome} no Combina!`} />
          {noDiaD ? (
            <Link
              href={`/organizador/eventos/${id}/dia-d`}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-extrabold text-white shadow-sm hover:bg-amber-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-500 dark:bg-amber-600 dark:hover:bg-amber-500"
            >
              <Icone nome="relogio" tamanho={18} /> Modo Dia D
            </Link>
          ) : null}
          <Link href={`/organizador/marketplace?eventoId=${id}`} className={classeBotao}>
            <Icone nome="busca" tamanho={18} /> Buscar fornecedores
          </Link>
          <Link href={`/organizador/eventos/${id}/editar`} className={classeBotaoSecundario}>Editar</Link>
        </>
      ) : undefined}
    >
      <AbasEvento evento={{ id, nome: evento.nome, status: evento.status, souDono: true }} atual="resumo" />
      {noDiaD ? (
        <div className="flex flex-col gap-3 rounded-2xl border-2 border-amber-500/40 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-950/20 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm">
              <Icone nome="relogio" tamanho={22} />
            </span>
            <div>
              <p className="font-extrabold text-amber-950 dark:text-amber-100">O Modo Dia D está ativo!</p>
              <p className="text-xs text-amber-800 dark:text-amber-200">Acompanhe a chegada dos fornecedores, tarefas do dia e cronograma em tempo real.</p>
            </div>
          </div>
          <Link
            href={`/organizador/eventos/${id}/dia-d`}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 text-sm font-bold text-white shadow-sm hover:bg-amber-600"
          >
            Abrir Modo Dia D →
          </Link>
        </div>
      ) : null}
      {dataAlterada ? <Celebracao titulo="Data alterada!" texto="Os fornecedores foram avisados da nova data." /> : null}
      {criado ? <Celebracao titulo="Evento criado!" texto="Agora é escolher os fornecedores: a jornada abaixo mostra o próximo passo." /> : null}

      {ativo ? <JornadaEvento evento={evento} tarefas={tarefas} contratacoes={doEvento} solicitacoes={solicitacoes.dados} dash={dash} /> : null}

      {ativo && recEvento && recEvento.categoriasFaltando.length > 0 ? (
        <section aria-label="Recomendações para completar o evento" className="rounded-3xl border border-combina-border-focus bg-combina-primary-light/40 p-5 md:p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-combina-primary-dark">
                Sugestão inteligente
              </span>
              <h2 className="text-lg font-extrabold text-combina-dark">
                {recEvento.mensagem}
              </h2>
            </div>
            <Link
              href={`/organizador/marketplace?eventoId=${id}`}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-combina-surface px-4 py-1.5 text-xs font-bold text-combina-dark shadow-sm hover:bg-white"
            >
              Explorar categorias <Icone nome="seta" tamanho={14} />
            </Link>
          </div>

          {recEvento.fornecedoresSugeridos.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {recEvento.fornecedoresSugeridos.map((f) => (
                <Link
                  key={f.id}
                  href={`/organizador/marketplace/${f.id}`}
                  className="comprime flex items-center gap-3 rounded-2xl bg-white p-3 shadow-card transition-shadow hover:shadow-marca"
                >
                  <span
                    aria-hidden="true"
                    className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-combina-primary-light text-sm font-extrabold text-combina-primary-dark"
                  >
                    {f.nomeComercial.slice(0, 1)}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-xs font-bold text-combina-dark">{f.nomeComercial}</span>
                    <span className="truncate text-[11px] font-semibold text-combina-text-muted">
                      {f.categorias
                        .map((c) => CATEGORIAS[c as keyof typeof CATEGORIAS] || c)
                        .join(', ') || `${f.cidade}/${f.uf}`}
                    </span>
                    {f.notaMedia ? (
                      <span className="text-[11px] font-bold text-combina-primary">
                        ★ {Number(f.notaMedia).toFixed(1)} ({f.totalAvaliacoes})
                      </span>
                    ) : null}
                  </div>
                  <Icone nome="seta" tamanho={14} className="shrink-0 text-combina-text-muted" />
                </Link>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
      <div className="flex min-w-0 flex-col gap-5 md:gap-6">
      <Secao titulo="Pedidos de orçamento" descricao="Os fornecedores para quem você pediu proposta e em que pé está cada um.">
        {solicitacoes.dados.length === 0 ? (
          <Vazio icone="documento">
            Nenhum pedido neste evento ainda. Busque fornecedores perto do local e peça a primeira proposta.
          </Vazio>
        ) : (
          <ul className="flex flex-col divide-y divide-combina-border-light">
            {solicitacoes.dados.map((s) => {
              const abertas = s.propostas.filter((p) => p.status === 'ENVIADA').length;
              return (
                <li key={s.id}>
                  <Link href={`/organizador/solicitacoes/${s.id}`} className="group flex min-h-14 items-center gap-3 py-3 first:pt-0">
                    <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-combina-primary-light text-sm font-extrabold text-combina-primary-dark">
                      {(s.perfilFornecedor?.nomeComercial ?? 'F').slice(0, 1)}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-bold group-hover:underline">{s.perfilFornecedor?.nomeComercial ?? 'Fornecedor'}</span>
                      <span className="text-sm text-combina-text-muted">
                        {abertas > 0 ? `${abertas} ${abertas === 1 ? 'proposta para decidir' : 'propostas para decidir'}` : `Pedido em ${formatarData(s.criadoEm, false)}`}
                      </span>
                      <span className="mt-1 sm:hidden"><Selo cor={abertas > 0 ? 'terracota' : s.status === 'PENDENTE' ? 'amarelo' : 'azul'}>{abertas > 0 ? 'Proposta recebida' : STATUS_SOLICITACAO[s.status]}</Selo></span>
                    </span>
                    <span className="hidden sm:inline-flex"><Selo cor={abertas > 0 ? 'terracota' : s.status === 'PENDENTE' ? 'amarelo' : 'azul'}>{abertas > 0 ? 'Proposta recebida' : STATUS_SOLICITACAO[s.status]}</Selo></span>
                    <Icone nome="seta" tamanho={16} className="hidden shrink-0 text-combina-text-muted sm:block" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Secao>

      {comparaveis.length >= 2 ? (
        <Secao titulo="Comparar propostas">
          <p className="text-sm text-combina-text-muted">Marque de 2 a 4 propostas recebidas para ver preço, sinal, o que está incluso e a reputação lado a lado.</p>
          <form method="get" action={`/organizador/eventos/${id}/comparar`} role="search" className="flex flex-col gap-3">
            <fieldset className="flex flex-col gap-2">
              <legend className="sr-only">Propostas para comparar</legend>
              {comparaveis.map((c) => (
                <label key={c.id} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-[1.5px] border-combina-border-focus bg-white px-4 has-[:checked]:border-combina-primary has-[:checked]:bg-combina-primary-light">
                  <CaixaMarcar name="ids" value={c.id} />
                  <span className="flex-1 text-sm font-bold">{c.fornecedor}</span>
                  <span className="text-sm">{formatarBRL(c.valor)}</span>
                </label>
              ))}
            </fieldset>
            <div><button type="submit" className={classeBotaoSecundario}>Comparar selecionadas</button></div>
          </form>
        </Secao>
      ) : null}

      <Secao titulo="Contratações">
        {doEvento.length === 0 ? (
          <Vazio icone="loja">Nenhum fornecedor contratado para este evento ainda.</Vazio>
        ) : (
          <ul className="flex flex-col divide-y divide-combina-border-light">
            {doEvento.map((c) => (
              <li key={c.id}>
                <Link href={`/organizador/contratacoes/${c.id}`} className="group flex min-h-14 items-center gap-3 py-3 first:pt-0">
                  <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-combina-success-bg text-combina-success-text">
                    <Icone nome="check" tamanho={18} />
                  </span>
                  <span className="min-w-0 flex-1 truncate font-bold group-hover:underline">{c.perfilFornecedor.nomeComercial}</span>
                  <span className="font-extrabold tabular-nums">{formatarBRL(c.valor)}</span>
                  <Icone nome="seta" tamanho={16} className="hidden shrink-0 text-combina-text-muted sm:block" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Secao>
      </div>
      <div className="flex min-w-0 flex-col gap-5 md:gap-6 lg:sticky lg:top-6">
      <Secao titulo="Detalhes">
        <Dados
          itens={[
            ['Situação', <Selo key="s" cor={ativo ? 'verde' : 'cinza'}>{ativo ? 'Ativo' : 'Cancelado'}</Selo>],
            ['Data', evento.data ? formatarData(evento.data) : 'A definir'],
            ['Local', `${evento.endereco ? `${evento.endereco} · ` : ''}${evento.cidade}/${evento.uf}`],
            ['Convidados', evento.convidadosEstimados?.toString() ?? '—'],
            ['Descrição', evento.descricao ?? '—'],
          ]}
        />
        {ativo ? (
          <Link href={`/organizador/eventos/${id}/mudar-data`} className={`${classeLink} inline-flex min-h-11 items-center self-start`}>Mudar a data do evento</Link>
        ) : null}
        {ativo ? (
          <AcaoConfirmada
            acao={cancelarEvento.bind(null, id)}
            rotulo="Cancelar evento"
            perigo
            confirmacao="Cancelar este evento? Esta ação não pode ser desfeita."
          />
        ) : null}
      </Secao>

      </div>
      </div>
    </Pagina>
  );
}
