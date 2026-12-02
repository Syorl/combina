import Link from 'next/link';
import { ViewTransition } from 'react';
import { CampoBusca } from '@/components/layout/campo-busca';
import { ContinuarDeOndeParou } from '@/components/layout/continuar';
import { ProximoPasso, type Passo } from '@/components/layout/proximo-passo';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Carrossel } from '@/components/ui/carrossel';
import { Contador } from '@/components/ui/contador';
import { Secao, Vazio, classeBotao, classeBotaoSecundario, classeLink } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { Banner, CartaoLojaLinha, CartaoLojaMini, CategoriaRedonda, SecaoHorizontal, type DadosLoja } from '@/components/ui/vitrine';
import { CartaoCombo } from '@/features/combos/cartao-combo';
import { aceitarConvite, recusarConvite } from '@/features/equipe/actions';
import { diasAte } from '@/features/eventos/jornada';
import { chamarApi } from '@/lib/api';
import { CATEGORIAS, formatarBRL, formatarData, rotuloDistancia } from '@/lib/formatar';
import { lerLocal } from '@/lib/local';
import type { Categoria, Combo, Contratacao, ConvitePendente, Evento, EventoDaEquipe, FornecedorPublico, ItemFavorito, MeusCreditos, Pagina as PaginaApi, Solicitacao } from '@/types/dominio';

/** Só o que o Início usa de `/agora/abertos` e `/agora/ofertas` (contrato em docs/combina-agora.md). */
interface AbertoAgora {
  id: string;
  nomeComercial: string;
  logoUrl: string | null;
  capaUrl?: string | null;
  categoria?: string | null;
  distanciaKm: number | null;
  notaMedia: number | null;
  totalAvaliacoes?: number;
  tempoPreparoMin: number | null;
  taxaEntrega: string | number | null;
  entrega: boolean;
}
interface OfertaAgora {
  id: string;
  titulo: string;
  descricao: string | null;
  perfilFornecedorId: string;
  nomeFornecedor: string;
  percentualDesconto: number | null;
  precoPromocional: string | number | null;
}

const lista = <T,>(d: unknown): T[] => (Array.isArray(d) ? (d as T[]) : Array.isArray((d as { dados?: unknown } | null)?.dados) ? (d as { dados: T[] }).dados : []);
const tempo = (min: number | null) => (min && min > 0 ? `${min}–${min + 10} min` : null);
const taxa = (a: AbertoAgora) => (!a.entrega ? 'Só retirada' : Number(a.taxaEntrega ?? 0) > 0 ? `Entrega ${formatarBRL(String(a.taxaEntrega))}` : 'Entrega grátis');
const ehCategoria = (c: unknown): c is Categoria => typeof c === 'string' && c in CATEGORIAS;

function precoMinimo(f: FornecedorPublico): string | null {
  const precos = [f.precoAPartirDe ?? NaN, ...f.servicos.map((s) => (s.precoBase ? Number(s.precoBase) : NaN))].filter((n) => Number.isFinite(n) && n > 0);
  return precos.length ? `a partir de ${formatarBRL(Math.min(...precos).toFixed(2))}` : null;
}

function deFornecedor(f: FornecedorPublico): DadosLoja {
  const categoria = f.servicos[0]?.categoria ?? 'OUTROS';
  return {
    href: `/organizador/marketplace/${f.id}`,
    nome: f.nomeComercial,
    logoUrl: f.logoUrl,
    capaUrl: f.capaUrl,
    categoria,
    rotuloCategoria: CATEGORIAS[categoria],
    nota: f.notaMedia,
    totalAvaliacoes: f.totalAvaliacoes,
    distancia: f.distanciaKm !== null && f.distanciaKm !== undefined ? rotuloDistancia(f.distanciaKm) : f.bairro,
    tempo: f.respondeRapido ? 'Responde em até 2 h' : null,
    detalhe: precoMinimo(f),
  };
}

interface RecomendadoHome {
  id: string;
  nomeComercial: string;
  cidade: string;
  uf: string;
  bairroNome?: string | null;
  logoUrl: string | null;
  capaUrl: string | null;
  notaMedia: number | null;
  totalAvaliacoes: number;
  categorias: string[];
}

function deRecomendado(f: RecomendadoHome, detalhe?: string): DadosLoja {
  const cat = ehCategoria(f.categorias?.[0]) ? f.categorias[0] : 'OUTROS';
  return {
    href: `/organizador/marketplace/${f.id}`,
    nome: f.nomeComercial,
    logoUrl: f.logoUrl,
    capaUrl: f.capaUrl,
    categoria: cat,
    rotuloCategoria: CATEGORIAS[cat],
    nota: f.notaMedia,
    totalAvaliacoes: f.totalAvaliacoes,
    distancia: f.bairroNome ?? `${f.cidade}/${f.uf}`,
    detalhe: detalhe ?? null,
  };
}

/**
 * Início do organizador, na ordem dos apps de entrega: busca grande, categorias em ícones redondos, banners,
 * o próximo passo, seções horizontais (abertos agora, mais bem avaliados, favoritos, peça de novo) e a lista
 * de fornecedores perto. Cada consulta que falha só esconde a sua seção.
 */
export async function InicioOrganizador({ primeiroNome }: { primeiroNome: string }) {
  const local = await lerLocal();
  const porLocal = local ? { municipioId: local.codigo, ...(local.bairro ? { bairroId: local.bairro.id } : {}) } : {};
  const [convites, daEquipe, eventos, creditos, contratacoes, enviadas, favoritos, perto, abertos, ofertas, combosR, pecaDeNovoResp, favoritosPertoResp] = await Promise.all([
    chamarApi<ConvitePendente[]>('/convites'),
    chamarApi<EventoDaEquipe[]>('/eventos/equipe'),
    chamarApi<PaginaApi<Evento>>('/eventos', { query: { porPagina: 3 } }),
    chamarApi<MeusCreditos>('/contratacoes/meus-creditos'),
    chamarApi<PaginaApi<Contratacao>>('/contratacoes', { query: { porPagina: 20 } }),
    chamarApi<PaginaApi<Solicitacao>>('/solicitacoes/enviadas', { query: { porPagina: 20 } }),
    chamarApi<PaginaApi<ItemFavorito>>('/favoritos', { query: { porPagina: 10 } }),
    local ? chamarApi<PaginaApi<FornecedorPublico>>('/fornecedores', { query: { municipioId: local.codigo, porPagina: 12 } }) : null,
    local ? chamarApi<unknown>('/agora/abertos', { query: porLocal }) : null,
    local ? chamarApi<unknown>('/agora/ofertas', { query: porLocal }) : null,
    chamarApi<Combo[]>('/combos', { query: { municipioId: local?.codigo, limite: 8 } }),
    chamarApi<RecomendadoHome[]>('/recomendacoes/organizador/peca-de-novo'),
    chamarApi<RecomendadoHome[]>('/recomendacoes/organizador/favoritos-perto'),
  ]);
  const combos = combosR.ok && Array.isArray(combosR.dados) ? combosR.dados : [];

  const saldoCredito = creditos.ok ? creditos.dados?.saldoDisponivel : undefined;
  const listaContratacoes = contratacoes.ok ? (contratacoes.dados?.dados ?? []) : [];
  const aguardandoSinal = listaContratacoes.filter((c) => c.status === 'PRE_RESERVADA' && c.preReservaExpiraEm && new Date(c.preReservaExpiraEm) > new Date());
  const listaEventos = eventos.ok ? (eventos.dados?.dados ?? []) : [];
  const principal = listaEventos.filter((e) => e.status === 'ATIVO' && new Date(e.data) > new Date()).sort((a, b) => a.data.localeCompare(b.data))[0];
  const respondidas = (enviadas.ok ? (enviadas.dados?.dados ?? []) : []).filter((x) => x.status === 'RESPONDIDA');
  const totalPedidos = enviadas.ok ? (enviadas.dados?.total ?? 0) : 0;
  const listaConvites = convites.ok ? (convites.dados ?? []) : [];
  const listaEquipe = daEquipe.ok ? (daEquipe.dados ?? []) : [];
  const fornecedores = perto?.ok ? (perto.dados?.dados ?? []) : [];
  const avaliados = [...fornecedores].filter((f) => f.notaMedia !== null && f.totalAvaliacoes > 0).sort((a, b) => (b.notaMedia ?? 0) - (a.notaMedia ?? 0));
  // Com poucas notas na cidade, a vitrine vira "Em destaque": os avaliados primeiro, depois os mais perto.
  const poucasNotas = avaliados.length < 3;
  const melhores = (poucasNotas ? [...avaliados, ...fornecedores.filter((f) => !avaliados.includes(f))] : avaliados).slice(0, 8);
  const favoritosLista = favoritos.ok ? (favoritos.dados?.dados ?? []) : [];
  const favoritosPerto = favoritosPertoResp.ok && Array.isArray(favoritosPertoResp.dados) ? favoritosPertoResp.dados : [];
  const pecaDeNovoApi = pecaDeNovoResp.ok && Array.isArray(pecaDeNovoResp.dados) ? pecaDeNovoResp.dados : [];
  const abertosLista = abertos?.ok ? lista<AbertoAgora>(abertos.dados).slice(0, 10) : [];
  const ofertasLista = ofertas?.ok ? lista<OfertaAgora>(ofertas.dados).slice(0, 4) : [];
  // "Peça de novo": prioriza a API de recomendações (inclui contratações e pedidos do Agora e exclui fornecedores bloqueados).
  const vistos = new Set<string>();
  const deNovoFallback = listaContratacoes
    .filter((c) => c.status === 'ATIVA' || (c.status === 'PRE_RESERVADA' && c.sinalPagoEm))
    .map((c) => c.perfilFornecedor)
    .filter((f) => !vistos.has(f.id) && vistos.add(f.id))
    .slice(0, 8);

  const passos: Passo[] = [];
  if (aguardandoSinal[0]) passos.push({ href: `/organizador/contratacoes/${aguardandoSinal[0].id}`, titulo: 'Pague o sinal', detalhe: `${aguardandoSinal[0].evento.nome} com ${aguardandoSinal[0].perfilFornecedor.nomeComercial}: a data fica reservada por pouco tempo.`, icone: 'carteira' });
  if (respondidas[0]) passos.push({ href: `/organizador/solicitacoes/${respondidas[0].id}`, titulo: respondidas.length === 1 ? 'Responda 1 proposta' : `Responda ${respondidas.length} propostas`, detalhe: 'Compare, aceite ou peça ajustes para fechar com o fornecedor.', icone: 'documento' });
  if (!principal) passos.push({ href: '/organizador/comecar', titulo: 'Crie o seu evento', detalhe: 'Três perguntas rápidas e o painel fica pronto.', icone: 'calendario' });
  else if (totalPedidos === 0) passos.push({ href: '/organizador/marketplace', titulo: 'Peça orçamentos', detalhe: `Encontre fornecedores para ${principal.nome} e peça propostas.`, icone: 'busca' });
  if (passos.length === 0 && principal) passos.push({ href: `/organizador/eventos/${principal.id}`, titulo: 'Veja a jornada do evento', detalhe: `Tarefas, orçamento e cronograma de ${principal.nome}.`, icone: 'calendario' });

  return (
    <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 pb-36 pt-4 md:gap-8 md:px-8 md:pb-14 md:pt-8">
      <div className="flex flex-col gap-3">
        <h1 className="text-[22px] font-extrabold leading-7 tracking-[-0.5px] md:text-[34px] md:leading-[40px] md:tracking-[-1px]">Olá, {primeiroNome}</h1>
        <CampoBusca variante="grande" />
      </div>

      <section aria-label="Categorias">
        <h2 className="sr-only">Categorias</h2>
        <Carrossel rotulo="Categorias" classe="-mx-4 md:mx-0" classeLista="gap-2 px-4 pb-1 md:grid md:grid-cols-10 md:overflow-visible md:px-0">
          <CategoriaRedonda href="/agora" rotulo="Agora" icone="raio" destaque />
          {(Object.entries(CATEGORIAS) as Array<[Categoria, string]>).map(([chave, rotulo]) => (
            <CategoriaRedonda key={chave} href={`/organizador/marketplace?categoria=${chave}`} rotulo={rotulo} categoria={chave} />
          ))}
        </Carrossel>
      </section>

      <section aria-label="Destaques">
        <h2 className="sr-only">Destaques</h2>
        <Carrossel rotulo="Destaques" classe="-mx-4 md:mx-0" classeLista="px-4 pb-2 md:px-0">
          {principal ? (
            <li className="w-[86%] max-w-[26rem] md:w-[24rem]">
              <ViewTransition name={`evento-${principal.id}`} share="morph" default="none">
                <Link href={`/organizador/eventos/${principal.id}`} className="comprime flex h-full min-h-[8.5rem] flex-col justify-between gap-2 rounded-3xl bg-combina-dark p-5 text-white shadow-marca transition-shadow hover:shadow-dropdown">
                  <span className="flex flex-col">
                    <span className="text-xs font-bold text-white/70">Seu próximo evento</span>
                    <span className="truncate text-lg font-extrabold tracking-[-0.3px]">{principal.nome}</span>
                  </span>
                  <span className="text-[28px] font-extrabold leading-8 tracking-[-0.6px] text-combina-primary-light">
                    {diasAte(principal.data) === 0 ? 'É hoje!' : diasAte(principal.data) === 1 ? 'Falta 1 dia' : <>Faltam <Contador valor={diasAte(principal.data)} /> dias</>}
                  </span>
                  <span className="text-xs text-white/70">{formatarData(principal.data, false)} em {principal.cidade}/{principal.uf}</span>
                </Link>
              </ViewTransition>
            </li>
          ) : null}
          {ofertasLista.map((o) => (
            <Banner
              key={o.id}
              href={`/agora/fornecedores/${o.perfilFornecedorId}`}
              titulo={o.titulo}
              texto={`${o.nomeFornecedor}${o.precoPromocional ? ` por ${formatarBRL(String(o.precoPromocional))}` : ''}`}
              selo={o.percentualDesconto ? `-${o.percentualDesconto}%` : undefined}
              acao="Ver oferta relâmpago"
              tom="marca"
            />
          ))}
          <Banner href="/agora" titulo="Pra hoje, no seu bairro" texto="Comida, bebida e serviços de quem está aberto agora, com entrega ou retirada." acao="Abrir o Agora" tom={ofertasLista.length ? 'claro' : 'marca'} icone="raio" />
          {totalPedidos === 0 ? <Banner href="/organizador/marketplace" titulo="Orçamentos sem ligar para ninguém" texto="Peça a vários fornecedores e compare as propostas lado a lado." acao="Pedir orçamentos" tom="claro" icone="documento" /> : null}
        </Carrossel>
      </section>

      <ProximoPasso passos={passos} />
      <ContinuarDeOndeParou />

      {aguardandoSinal.length > 0 ? (
        <section aria-label="Sinais a pagar" className="flex flex-col gap-3 rounded-2xl bg-combina-warning-bg p-5">
          <h2 className="text-xl font-extrabold tracking-[-0.3px]">Sinal a pagar ({aguardandoSinal.length})</h2>
          <ul className="flex flex-col gap-2">
            {aguardandoSinal.map((c) => (
              <li key={c.id}>
                <Link href={`/organizador/contratacoes/${c.id}`} className="flex min-h-12 flex-wrap items-center justify-between gap-2 rounded-xl bg-combina-surface px-4 py-3 text-sm font-bold hover:bg-combina-primary-light">
                  <span>{c.evento.nome} com {c.perfilFornecedor.nomeComercial}</span>
                  <span>{formatarBRL(c.valorSinal)} até {formatarData(c.preReservaExpiraEm as string)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {saldoCredito && Number(saldoCredito) > 0 ? (
        <p className="rounded-2xl bg-combina-success-bg p-4 text-sm font-medium text-combina-success-text">
          Você tem <strong>{formatarBRL(saldoCredito)}</strong> de crédito para abater o sinal da próxima contratação.
        </p>
      ) : null}
      {listaConvites.length > 0 ? (
        <section aria-label="Convites pendentes" className="flex flex-col gap-3 rounded-2xl bg-combina-primary-light p-5">
          <h2 className="text-xl font-extrabold tracking-[-0.3px]">Convites para equipes ({listaConvites.length})</h2>
          <ul className="flex flex-col gap-4">
            {listaConvites.map((c) => (
              <li key={c.id} className="flex flex-col gap-2">
                <p className="text-sm">
                  <strong>{c.evento.organizador.nome}</strong> convidou você para a equipe do evento <strong>{c.evento.nome}</strong> ({formatarData(c.evento.data, false)}, {c.evento.cidade}/{c.evento.uf}).
                </p>
                <div className="flex flex-wrap items-start gap-3">
                  <AcaoConfirmada acao={aceitarConvite.bind(null, c.id)} rotulo="Aceitar convite" />
                  <AcaoConfirmada acao={recusarConvite.bind(null, c.id)} rotulo="Recusar" perigo confirmacao="Recusar este convite?" />
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {!local ? (
        <Link href="/localizacao?voltar=/painel" className="comprime flex min-h-12 items-center gap-3 rounded-2xl bg-combina-surface px-4 py-3 text-sm font-bold shadow-card transition-shadow hover:shadow-marca">
          <Icone nome="pino" className="text-combina-primary" /> Escolha o bairro do evento para ver quem atende perto de você
        </Link>
      ) : null}

      {abertosLista.length > 0 ? (
        <SecaoHorizontal titulo="Abertos agora perto de você" verTodos="/agora">
          {abertosLista.map((a) => (
            <CartaoLojaMini
              key={a.id}
              loja={{
                href: `/agora/fornecedores/${a.id}`,
                nome: a.nomeComercial,
                logoUrl: a.logoUrl,
                capaUrl: a.capaUrl,
                categoria: ehCategoria(a.categoria) ? a.categoria : 'OUTROS',
                rotuloCategoria: ehCategoria(a.categoria) ? CATEGORIAS[a.categoria] : null,
                nota: a.notaMedia,
                totalAvaliacoes: a.totalAvaliacoes,
                distancia: a.distanciaKm !== null ? rotuloDistancia(a.distanciaKm) : null,
                tempo: tempo(a.tempoPreparoMin),
                taxa: taxa(a),
              }}
            />
          ))}
        </SecaoHorizontal>
      ) : null}

      {combos.length > 0 ? (
        <SecaoHorizontal titulo="Combos de parceiros">
          {combos.slice(0, 6).map((c) => (
            <li key={c.id} className="w-[82%] sm:w-[48%] md:w-80">
              <CartaoCombo combo={c} />
            </li>
          ))}
        </SecaoHorizontal>
      ) : null}

      {melhores.length > 0 && local ? (
        <SecaoHorizontal titulo={poucasNotas ? 'Em destaque perto de você' : 'Mais bem avaliados'} verTodos="/organizador/marketplace">
          {melhores.map((f) => (
            <CartaoLojaMini key={f.id} loja={deFornecedor(f)} />
          ))}
        </SecaoHorizontal>
      ) : null}

      {favoritosPerto.length > 0 ? (
        <SecaoHorizontal titulo="Seus favoritos perto" verTodos="/organizador/favoritos">
          {favoritosPerto.map((f) => (
            <CartaoLojaMini key={f.id} loja={deRecomendado(f)} />
          ))}
        </SecaoHorizontal>
      ) : favoritosLista.length > 0 ? (
        <SecaoHorizontal titulo="Seus favoritos perto" verTodos="/organizador/favoritos">
          {favoritosLista.map(({ fornecedor: f }) => (
            <CartaoLojaMini
              key={f.id}
              loja={{
                href: `/organizador/marketplace/${f.id}`,
                nome: f.nomeComercial,
                capaUrl: f.fotoUrl,
                categoria: f.categoria ?? 'OUTROS',
                rotuloCategoria: f.categoria ? CATEGORIAS[f.categoria] : null,
                nota: f.notaMedia,
                totalAvaliacoes: f.totalAvaliacoes,
                distancia: f.bairro ?? `${f.cidade}/${f.uf}`,
                tempo: f.disponivelHoje ? 'Livre hoje' : null,
                detalhe: f.precoMinimo ? `a partir de ${formatarBRL(String(f.precoMinimo))}` : null,
              }}
            />
          ))}
        </SecaoHorizontal>
      ) : null}

      {pecaDeNovoApi.length > 0 ? (
        <SecaoHorizontal titulo="Peça de novo" verTodos="/organizador/pedidos?aba=historico">
          {pecaDeNovoApi.map((f) => (
            <CartaoLojaMini key={f.id} loja={deRecomendado(f, 'Pedir de novo')} />
          ))}
        </SecaoHorizontal>
      ) : deNovoFallback.length > 0 ? (
        <SecaoHorizontal titulo="Peça de novo" verTodos="/organizador/pedidos?aba=historico">
          {deNovoFallback.map((f) => (
            <CartaoLojaMini key={f.id} loja={{ href: `/organizador/marketplace/${f.id}`, nome: f.nomeComercial, logoUrl: f.logoUrl, distancia: `${f.cidade}/${f.uf}`, detalhe: 'Pedir um novo orçamento' }} />
          ))}
        </SecaoHorizontal>
      ) : null}

      <Secao titulo="Seus próximos eventos" acao={listaEventos.length > 0 ? <Link href="/organizador/eventos" className={`${classeLink} inline-flex min-h-11 items-center text-sm`}>Ver todos</Link> : undefined}>
        {listaEventos.length === 0 ? (
          <Vazio icone="calendario" acao={<Link href="/organizador/comecar" className={classeBotao}>Criar o primeiro evento</Link>}>
            Você ainda não tem eventos. Crie um para pedir propostas a fornecedores e acompanhar o orçamento.
          </Vazio>
        ) : (
          <>
            <ul className="flex flex-col divide-y divide-combina-border-light">
              {listaEventos.map((e) => (
                <li key={e.id}>
                  <Link href={`/organizador/eventos/${e.id}`} className="group flex min-h-14 items-center gap-3 py-3">
                    <Icone nome="calendario" className="shrink-0 text-combina-primary" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-bold group-hover:underline">{e.nome}</span>
                      <span className="truncate text-sm text-combina-text-muted">{formatarData(e.data, false)} em {e.cidade}/{e.uf}</span>
                    </span>
                    <Icone nome="chevronDireita" tamanho={16} className="shrink-0 text-combina-text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/organizador/eventos/novo" className={`${classeBotaoSecundario} self-start`}>Novo evento</Link>
          </>
        )}
      </Secao>

      {listaEquipe.length > 0 ? (
        <Secao titulo="Eventos da equipe">
          <ul className="flex flex-col gap-2">
            {listaEquipe.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <Link href={`/organizador/eventos/${e.id}/tarefas`} className={`${classeLink} font-bold`}>{e.nome}</Link>
                <span className="text-combina-text-muted">{formatarData(e.data, false)} em {e.cidade}/{e.uf}, organizado por {e.organizador.nome}</span>
              </li>
            ))}
          </ul>
        </Secao>
      ) : null}

      {local ? (
        <section aria-label={`Fornecedores perto de você em ${local.rotulo}`} className="flex flex-col gap-3">
          <div className="flex items-end justify-between gap-3">
            <h2 className="text-[19px] font-extrabold leading-6 tracking-[-0.3px] md:text-[22px] md:leading-7">Fornecedores perto de você</h2>
            <Link href="/organizador/marketplace" className="inline-flex min-h-11 shrink-0 items-center gap-0.5 text-sm font-bold text-combina-primary-dark hover:underline">
              Ver todos <Icone nome="chevronDireita" tamanho={16} />
            </Link>
          </div>
          {fornecedores.length === 0 ? (
            <Vazio icone="busca" acao={<Link href={`/localizacao?voltar=/painel`} className={classeBotaoSecundario}>Trocar o bairro</Link>}>
              Ainda não há fornecedores atendendo {local.rotulo}.
            </Vazio>
          ) : (
            <ul aria-label={`Fornecedores perto de você em ${local.rotulo}`} className="-mx-2 flex flex-col md:mx-0 md:grid md:grid-cols-2 md:gap-3 lg:grid-cols-3">
              {fornecedores.map((f) => (
                <CartaoLojaLinha key={f.id} loja={deFornecedor(f)} />
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </main>
  );
}
