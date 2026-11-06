import Link from 'next/link';
import { Avatar } from '@/components/ui/avatar';
import { Pagina } from '@/components/layout/pagina';
import { Secao, Vazio, classeBotao, classeLink, lerPagina } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { FolhaNoCelular } from '@/components/ui/folha-celular';
import { ConcluirAcao } from '@/features/favoritos/concluir-acao';
import { RegistrarVisualizacao } from '@/features/verificacao/registrar-visualizacao';
import { CapaLoja } from '@/features/marketplace/capa-loja';
import { BotaoDenunciar } from '@/features/denuncias/botao-denunciar';
import { MapaCarregavel } from '@/features/localizacao/mapa-carregavel';
import { GaleriaPortfolio } from '@/features/portfolio/galeria';
import { ListaCombos } from '@/features/combos/cartao-combo';
import { FormSolicitacao } from '@/features/solicitacoes/form-solicitacao';
import { CalendarioDisponibilidade } from '@/features/disponibilidade/calendario-disponibilidade';
import { VitrinePacotes } from '@/features/pacotes/vitrine-pacotes';
import { CATEGORIAS, ehUuid, formatarBRL, formatarData, mesAtual } from '@/lib/formatar';
import { chamarApi } from '@/lib/api';
import { buscar, exigirUuid } from '@/lib/servidor';
import { Indicadores } from '@/features/avaliacoes/indicadores';
import { ROTULO_CRITERIO, formatarNota } from '@/features/avaliacoes/rotulos';
import { CRITERIOS, type DisponibilidadeMes, type Evento, type FornecedorPublico, type Pacote, type Pagina as PaginaApi, type RespostaAvaliacoes, type Combo, type FotoSalva } from '@/types/dominio';

export default async function PaginaFornecedor({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ avaliacoes?: string; pacote?: string; mes?: string; acao?: string }>;
}) {
  const id = exigirUuid((await params).id);
  const sp = await searchParams;
  const busca = sp;
  const paginaAvaliacoes = lerPagina(sp.avaliacoes);
  const hojeMes = mesAtual();
  const mes = sp.mes && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.mes) && sp.mes >= hojeMes ? sp.mes : hojeMes;
  const [fornecedor, eventos, avaliacoes, pacotesResp, dispResp] = await Promise.all([
    buscar<FornecedorPublico>(`/fornecedores/${id}`),
    buscar<PaginaApi<Evento>>('/eventos', { query: { porPagina: 50 } }),
    buscar<RespostaAvaliacoes>(`/fornecedores/${id}/avaliacoes`, { query: { pagina: paginaAvaliacoes, porPagina: 5 } }),
    chamarApi<Pacote[]>(`/fornecedores/${id}/pacotes`),
    chamarApi<DisponibilidadeMes>(`/fornecedores/${id}/disponibilidade`, { query: { mes } }),
  ]);
  const [salvasResp, combosResp] = await Promise.all([
    chamarApi<FotoSalva[]>('/moodboard/salvas'),
    chamarApi<Combo[]>('/combos', { query: { fornecedorId: id, limite: 6 } }),
  ]);
  const salvas = salvasResp.ok && Array.isArray(salvasResp.dados) ? salvasResp.dados : [];
  const combos = combosResp.ok && Array.isArray(combosResp.dados) ? combosResp.dados : [];
  const pacotes = pacotesResp.dados ?? [];
  const pacoteInicial = sp.pacote && ehUuid(sp.pacote) && pacotes.some((p) => p.id === sp.pacote) ? sp.pacote : undefined;
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const ativos = eventos.dados.filter((e) => e.status === 'ATIVO' && new Date(e.data) > new Date());
  // Aviso antes de pedir proposta: consulta a disponibilidade do fornecedor na data de cada evento (falha da consulta = sem aviso).
  const indisponiveis: Record<string, string> = {};
  await Promise.all(
    ativos.slice(0, 20).map(async (e) => {
      const r = await chamarApi<{ disponivel: boolean; motivo?: string }>(`/fornecedores/${id}/disponibilidade`, { query: { data: e.data } });
      if (r.ok && r.dados && !r.dados.disponivel) indisponiveis[e.id] = r.dados.motivo ?? 'sem vaga nessa data';
    }),
  );

  const precos = [...pacotes.map((p) => Number(p.precoAPartirDe)), ...fornecedor.servicos.map((x) => (x.precoBase ? Number(x.precoBase) : NaN))].filter((n) => Number.isFinite(n) && n > 0);
  const aPartirDe = precos.length ? formatarBRL(Math.min(...precos).toFixed(2)) : null;
  const categorias = [...new Set(fornecedor.servicos.map((x) => CATEGORIAS[x.categoria]))];
  const temFotos = Boolean(fornecedor.fotos && fornecedor.fotos.length > 0);
  const temDatas = Boolean(dispResp.ok && dispResp.dados);
  const secoes: Array<[string, string, boolean]> = [
    ['sobre', 'Sobre', true],
    ['portfolio', 'Portfólio', temFotos],
    ['combos', 'Combos', combos.length > 0],
    ['pacotes', 'Pacotes', pacotes.length > 0],
    ['servicos', 'Serviços', true],
    ['avaliacoes', 'Avaliações', true],
    ['pedir', 'Pedir orçamento', true],
  ];

  return (
    <Pagina titulo={fornecedor.nomeComercial} tituloOculto>
      <RegistrarVisualizacao fornecedorId={id} />
      <ConcluirAcao fornecedorId={id} nome={fornecedor.nomeComercial} acao={busca.acao} jaFavorito={fornecedor.favorito ?? false} />
      <CapaLoja fornecedor={fornecedor} selo={avaliacoes.indicadores.seloExcelencia} favorito={fornecedor.favorito ?? false} />

      {/* Atalhos das seções: a loja é longa, e cada parte tem nome. */}
      <nav aria-label="Seções da loja" className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <ul className="flex gap-2 pb-1">
          {secoes.filter(([, , mostrar]) => mostrar).map(([ancora, rotulo]) => (
            <li key={ancora}>
              <a href={`#${ancora}`} className="inline-flex min-h-11 shrink-0 items-center rounded-full border-[1.5px] border-combina-border-focus bg-combina-surface px-4 text-sm font-bold text-combina-dark hover:border-combina-dark">{rotulo}</a>
            </li>
          ))}
        </ul>
      </nav>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-5 md:gap-6">
          <Secao titulo="Sobre" id="sobre">
            <p className="max-w-[62ch] text-[17px] leading-[27px] text-combina-text-subtle">{fornecedor.descricao}</p>
            <ul className="flex flex-wrap gap-2 text-sm">
              <li className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-combina-background px-3 font-semibold"><Icone nome="pino" tamanho={15} />{fornecedor.bairro ? `${fornecedor.bairro}, ` : ''}{fornecedor.cidade}/{fornecedor.uf}</li>
              <li className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-combina-background px-3 font-semibold"><Icone nome="seta" tamanho={15} />Atende até {fornecedor.raioAtendimentoKm} km</li>
              {categorias.map((c) => <li key={c} className="inline-flex min-h-9 items-center rounded-full bg-combina-primary-light px-3 font-semibold text-combina-primary-dark">{c}</li>)}
            </ul>
            <details className="group rounded-2xl bg-combina-background">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-bold">
                Ver a área de atendimento no mapa
                <Icone nome="seta" tamanho={16} className="transition-transform group-open:rotate-90" />
              </summary>
              <div className="flex flex-col gap-2 px-4 pb-4">
                <MapaCarregavel
                  pontos={[{ latitude: fornecedor.latitude, longitude: fornecedor.longitude, rotulo: `${fornecedor.bairro ? `${fornecedor.bairro}, ` : ''}${fornecedor.cidade}, ${fornecedor.uf}: atendimento em até ${fornecedor.raioAtendimentoKm} km`, raioKm: fornecedor.raioAtendimentoKm }]}
                  descricao={`Mapa da área de atendimento: centro de ${fornecedor.bairro ? `${fornecedor.bairro}, ` : ''}${fornecedor.cidade}, ${fornecedor.uf}, raio de ${fornecedor.raioAtendimentoKm} km`}
                />
                <p className="text-xs text-combina-text-muted">O mapa mostra só o centro do bairro ou da cidade e o raio de atendimento, nunca o endereço do fornecedor.</p>
              </div>
            </details>
          </Secao>

          {temFotos ? (
            <Secao titulo="Portfólio" id="portfolio" descricao={ativos.length > 0 ? 'Toque no coração para guardar a foto no moodboard do seu evento.' : 'Trabalhos reais, descritos pelo fornecedor.'}>
              <GaleriaPortfolio fotos={fornecedor.fotos ?? []} moodboard={{ eventos: ativos.map((e) => ({ id: e.id, nome: e.nome })), salvas }} />
            </Secao>
          ) : null}

          {combos.length > 0 ? (
            <Secao titulo="Combos com parceiros" id="combos" descricao="Pacotes montados junto com outras lojas, com desconto. Um pedido só chega a todos.">
              <ListaCombos combos={combos} />
            </Secao>
          ) : null}

          {pacotes.length > 0 ? (
            <Secao titulo="Pacotes" id="pacotes" descricao="Escolha um pacote para pedir o orçamento já com ele.">
              <VitrinePacotes pacotes={pacotes} hrefPedido={(p) => `/organizador/marketplace/${id}?pacote=${p.id}#pedir`} />
            </Secao>
          ) : null}

          <Secao titulo="Serviços" id="servicos">
            {fornecedor.servicos.length === 0 ? (
              <Vazio icone="caixa">Este fornecedor ainda não cadastrou serviços.</Vazio>
            ) : (
              <ul className="grid gap-3 sm:grid-cols-2">
                {fornecedor.servicos.map((x) => (
                  <li key={x.id} className="flex flex-col gap-1.5 rounded-2xl bg-combina-background p-4">
                    <span className="text-xs font-bold text-combina-primary-dark">{CATEGORIAS[x.categoria]}</span>
                    <p className="font-extrabold leading-6">{x.titulo}</p>
                    <p className="line-clamp-3 text-sm leading-5 text-combina-text-subtle">{x.descricao}</p>
                    <p className="mt-auto pt-1 text-sm">{x.precoBase ? <>a partir de <strong className="font-extrabold tabular-nums">{formatarBRL(x.precoBase)}</strong></> : <span className="text-combina-text-muted">Preço sob consulta</span>}</p>
                  </li>
                ))}
              </ul>
            )}
          </Secao>

          <Secao titulo="Avaliações de organizadores" id="avaliacoes" descricao="Só quem contratou pelo Combina pode avaliar.">
            <Indicadores indicadores={avaliacoes.indicadores} />
            {avaliacoes.dados.length > 0 ? (
              <ul className="flex flex-col divide-y divide-combina-border-light border-t border-combina-border-light">
                {avaliacoes.dados.map((a) => (
                  <li key={a.id} className="flex gap-3 py-4">
                    <Avatar nome={a.organizador.primeiroNome} fotoUrl={a.organizador.fotoUrl} tamanho="size-10" />
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                        <span className="font-extrabold">{a.organizador.primeiroNome}</span>
                        <span className="font-bold text-combina-primary-dark" aria-label={`${formatarNota(a.nota)} de 5`}>★ {formatarNota(a.nota)}</span>
                        <time dateTime={a.criadoEm} className="text-xs text-combina-text-muted">{formatarData(a.criadoEm, false)}</time>
                      </p>
                      {a.comentario ? <p className="max-w-prose text-[15px] leading-[23px] text-combina-text-subtle">{a.comentario}</p> : null}
                      <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-combina-text-muted">
                        {CRITERIOS.filter((c) => a[c] !== null).map((c) => <span key={c}>{ROTULO_CRITERIO[c]} {a[c]}</span>)}
                      </p>
                      {a.resposta ? <p className="max-w-prose rounded-2xl rounded-tl-md bg-combina-background px-4 py-3 text-sm"><strong>Resposta do fornecedor:</strong> {a.resposta}</p> : null}
                      <BotaoDenunciar alvo="AVALIACAO" alvoId={a.id} rotulo="Denunciar avaliação" />
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
            <AvaliacoesPaginacao id={id} pagina={avaliacoes.pagina} totalPaginas={avaliacoes.totalPaginas} />
          </Secao>

          <BotaoDenunciar alvo="PERFIL_FORNECEDOR" alvoId={id} rotulo="Denunciar este perfil" />
        </div>

        {/* Lateral: o pedido de orçamento sempre à mão (fixa no computador). */}
        <aside aria-label="Pedir orçamento" className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-6">
          <Secao titulo="Pedir orçamento" id="pedir" tom="destaque" descricao={aPartirDe ? <>Preços a partir de <strong className="text-[15px] font-extrabold text-combina-dark">{aPartirDe}</strong>. A proposta chega com valor, sinal e o que está incluso.</> : 'A proposta chega com valor, sinal e o que está incluso.'}>
            {ativos.length === 0 ? (
              <Vazio icone="calendario" acao={<Link href="/organizador/eventos/novo" className={classeBotao}>Criar evento</Link>}>
                Para pedir orçamento, crie um evento com data futura.
              </Vazio>
            ) : (
              <FolhaNoCelular rotulo="Pedir orçamento" titulo="Pedir orçamento">
                <FormSolicitacao
                  fornecedorId={id}
                  eventos={ativos.map((e) => [e.id, `${e.nome} (${formatarData(e.data, false)})`])}
                  servicos={fornecedor.servicos.map((x) => [x.id, x.titulo])}
                  pacotes={pacotes.map((p) => [p.id, `${p.nome} · a partir de ${formatarBRL(p.precoAPartirDe)}`])}
                  pacoteInicial={pacoteInicial}
                  indisponiveis={indisponiveis}
                  moodboards={salvas.reduce<Record<string, number>>((acc, x) => ({ ...acc, [x.eventoId]: (acc[x.eventoId] ?? 0) + 1 }), {})}
                />
              </FolhaNoCelular>
            )}
          </Secao>
          {temDatas && dispResp.dados ? (
            <Secao titulo="Datas livres" id="datas">
              <CalendarioDisponibilidade disp={dispResp.dados} hoje={hoje} mesMinimo={hojeMes} hrefMes={(m) => `/organizador/marketplace/${id}?mes=${m}#datas`} />
            </Secao>
          ) : null}
        </aside>
      </div>

      {/* No celular, o pedido fica a um toque: atalho fixo acima da barra de abas. */}
      <a href="#pedir" className={`${classeBotao} fixed bottom-[84px] left-1/2 z-30 -translate-x-1/2 whitespace-nowrap shadow-marca lg:hidden`}>
        <Icone nome="documento" tamanho={18} /> Pedir orçamento
      </a>
    </Pagina>
  );
}

function AvaliacoesPaginacao({ id, pagina, totalPaginas }: { id: string; pagina: number; totalPaginas: number }) {
  if (totalPaginas <= 1) return null;
  const href = (p: number) => `/organizador/marketplace/${id}?avaliacoes=${p}`;
  return (
    <nav aria-label="Paginação das avaliações" className="flex items-center justify-between text-sm">
      {pagina > 1 ? <Link href={href(pagina - 1)} className={classeLink}>← Anteriores</Link> : <span />}
      <span>Página {pagina} de {totalPaginas}</span>
      {pagina < totalPaginas ? <Link href={href(pagina + 1)} className={classeLink}>Próximas →</Link> : <span />}
    </nav>
  );
}
