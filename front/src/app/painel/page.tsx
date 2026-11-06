import { Carrossel } from '@/components/ui/carrossel';
import { Contador } from '@/components/ui/contador';
import { LojaPronta } from '@/features/onboarding/loja-pronta';
import { ProximoPasso, type Passo } from '@/components/layout/proximo-passo';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ViewTransition } from 'react';
import { Cabecalho, MENUS, Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Secao, Selo, Vazio, classeBotao, classeBotaoSecundario, classeLink } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { ContinuarDeOndeParou } from '@/components/layout/continuar';
import { BoasVindas } from '@/components/layout/boas-vindas';
import { IlustracaoCategoria } from '@/components/ui/ilustracoes';
import { diasAte } from '@/features/eventos/jornada';
import { lerLocal } from '@/lib/local';
import { aceitarConvite, recusarConvite } from '@/features/equipe/actions';
import { chamarApi } from '@/lib/api';
import { CATEGORIAS, STATUS_APROVACAO, STATUS_SOLICITACAO, formatarBRL, formatarData, mesAtual, rotuloDistancia } from '@/lib/formatar';
import { exigirUsuario } from '@/lib/servidor';
import type {
  AgendaMes,
  ConvitePendente,
  FornecedorPublico,
  Contratacao,
  PedidoMudancaData,
  MeusCreditos,
  Evento,
  EventoDaEquipe,
  Pagina as PaginaApi,
  PerfilFornecedor,
  Solicitacao,
  BloqueioAgendaFornecedor,
  Pacote,
} from '@/types/dominio';

const COR_APROVACAO = { PENDENTE: 'amarelo', APROVADO: 'verde', REJEITADO: 'vermelho', SUSPENSO: 'vermelho' } as const;

/** Início: cada perfil vê o que tem para fazer agora. Listas que falham ficam vazias, sem derrubar a página. */
const ATALHO = 'group flex min-h-14 items-center gap-3 rounded-2xl bg-combina-background px-3 py-2.5 text-sm font-bold text-combina-dark transition-colors hover:bg-combina-primary-light hover:text-combina-primary-dark';
const ATALHO_ICONE = 'flex size-9 shrink-0 items-center justify-center rounded-xl bg-combina-surface text-combina-primary-dark shadow-card';

const mesCurto = (iso: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', month: 'short' }).format(new Date(iso)).replace('.', '');
const diaDoMes = (iso: string) => new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit' }).format(new Date(iso));

/** Linha compacta com bloco de data (dentro de uma seção): para eventos e pedidos no Início. */
function LinhaData({ href, data, titulo, detalhe, fim }: { href: string; data: string | null; titulo: string; detalhe?: string; fim?: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="group flex min-h-16 items-center gap-3 py-3 first:pt-0">
        <span aria-hidden="true" className="flex size-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-combina-primary-light text-combina-primary-dark">
          {data ? (
            <>
              <span className="text-[17px] font-extrabold leading-5 tabular-nums">{diaDoMes(data)}</span>
              <span className="text-[10px] font-bold leading-3">{mesCurto(data)}</span>
            </>
          ) : (
            <Icone nome="calendario" tamanho={18} />
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate font-bold group-hover:underline">{titulo}</span>
          {detalhe ? <span className="truncate text-sm text-combina-text-muted">{detalhe}</span> : null}
          {fim ? <span className="mt-1 sm:hidden">{fim}</span> : null}
        </span>
        {fim ? <span className="hidden shrink-0 sm:block">{fim}</span> : null}
        <Icone nome="seta" tamanho={16} className="hidden shrink-0 text-combina-text-muted sm:block" />
      </Link>
    </li>
  );
}

export default async function Painel() {
  const usuario = await exigirUsuario();
  // A página inicial do admin é a caixa de entrada de atenção; as métricas ficam em /admin/metricas.
  if (usuario.perfil === 'ADMIN') redirect('/admin/atencao');
  const primeiroNome = usuario.nome.split(' ')[0];
  const atalhos = MENUS[usuario.perfil].filter((item) => item.href !== '/painel');

  return (
    <>
      <Cabecalho usuario={usuario} />
      <BoasVindas perfil={usuario.perfil} nome={usuario.nome} />
      <Pagina titulo={`Olá, ${primeiroNome}`}>
        {usuario.perfil === 'ORGANIZADOR' ? <InicioOrganizador /> : null}
        {usuario.perfil === 'FORNECEDOR' ? <InicioFornecedor /> : null}

        <ContinuarDeOndeParou />

        <Secao titulo="Atalhos">
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {atalhos.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className={ATALHO}>
                  <span aria-hidden="true" className={ATALHO_ICONE}><Icone nome={item.icone} tamanho={18} /></span>
                  {item.rotulo}
                </Link>
              </li>
            ))}
            <li>
                <Link href="/ocorrencias" className={ATALHO}>
                  <span aria-hidden="true" className={ATALHO_ICONE}><Icone nome="escudo" tamanho={18} /></span>
                  Minhas ocorrências
                </Link>
              </li>
            <li>
              <Link href="/denuncias" className={ATALHO}>
                <span aria-hidden="true" className={ATALHO_ICONE}><Icone nome="alerta" tamanho={18} /></span>
                Minhas denúncias
              </Link>
            </li>
          </ul>
        </Secao>
      </Pagina>
    </>
  );
}

async function InicioOrganizador() {
  const [convites, daEquipe, eventos, creditos, contratacoes, enviadas, pecaDeNovoResp, favoritosPertoResp] = await Promise.all([
    chamarApi<ConvitePendente[]>('/convites'),
    chamarApi<EventoDaEquipe[]>('/eventos/equipe'),
    chamarApi<PaginaApi<Evento>>('/eventos', { query: { porPagina: 3 } }),
    chamarApi<MeusCreditos>('/contratacoes/meus-creditos'),
    chamarApi<PaginaApi<Contratacao>>('/contratacoes', { query: { porPagina: 20 } }),
    chamarApi<PaginaApi<Solicitacao>>('/solicitacoes/enviadas', { query: { porPagina: 20 } }),
    chamarApi<FornecedorPublico[]>('/recomendacoes/organizador/peca-de-novo'),
    chamarApi<FornecedorPublico[]>('/recomendacoes/organizador/favoritos-perto'),
  ]);
  const pecaDeNovo = pecaDeNovoResp.ok && Array.isArray(pecaDeNovoResp.dados) ? pecaDeNovoResp.dados : [];
  const favoritosPerto = favoritosPertoResp.ok && Array.isArray(favoritosPertoResp.dados) ? favoritosPertoResp.dados : [];
  const saldoCredito = creditos.ok ? creditos.dados?.saldoDisponivel : undefined;
  const aguardandoSinal = (contratacoes.ok ? (contratacoes.dados?.dados ?? []) : []).filter(
    (c) => c.status === 'PRE_RESERVADA' && c.preReservaExpiraEm && new Date(c.preReservaExpiraEm) > new Date(),
  );
  const local = await lerLocal();
  const pertoDeVoce = local ? await chamarApi<PaginaApi<FornecedorPublico>>('/fornecedores', { query: { municipioId: local.codigo, porPagina: 8 } }) : null;
  const perto = pertoDeVoce?.ok ? (pertoDeVoce.dados?.dados ?? []) : [];
  const principal = (eventos.ok ? (eventos.dados?.dados ?? []) : []).filter((e) => e.status === 'ATIVO' && new Date(e.data) > new Date()).sort((a, b) => a.data.localeCompare(b.data))[0];
  const respondidas = (enviadas.ok ? (enviadas.dados?.dados ?? []) : []).filter((x) => x.status === 'RESPONDIDA');
  const totalPedidos = enviadas.ok ? (enviadas.dados?.total ?? 0) : 0;
  const passos: Passo[] = [];
  if (aguardandoSinal[0]) passos.push({ href: `/organizador/contratacoes/${aguardandoSinal[0].id}`, titulo: 'Pague o sinal', detalhe: `${aguardandoSinal[0].evento.nome} com ${aguardandoSinal[0].perfilFornecedor.nomeComercial}: a data fica reservada por pouco tempo.`, icone: 'carteira' });
  if (respondidas[0]) passos.push({ href: `/organizador/solicitacoes/${respondidas[0].id}`, titulo: respondidas.length === 1 ? 'Responda 1 proposta' : `Responda ${respondidas.length} propostas`, detalhe: 'Compare, aceite ou peça ajustes para fechar com o fornecedor.', icone: 'documento' });
  if (!principal) passos.push({ href: '/organizador/comecar', titulo: 'Crie o seu evento', detalhe: 'Três perguntas rápidas e o painel fica pronto.', icone: 'calendario' });
  else if (totalPedidos === 0) passos.push({ href: '/organizador/marketplace', titulo: 'Peça orçamentos', detalhe: `Encontre fornecedores para ${principal.nome} e peça propostas.`, icone: 'busca' });
  if (passos.length === 0 && principal) passos.push({ href: `/organizador/eventos/${principal.id}`, titulo: 'Veja a jornada do evento', detalhe: `Tarefas, orçamento e cronograma de ${principal.nome}.`, icone: 'calendario' });
  const listaConvites = convites.ok ? (convites.dados ?? []) : [];
  const listaEquipe = daEquipe.ok ? (daEquipe.dados ?? []) : [];
  const listaEventos = eventos.ok ? (eventos.dados?.dados ?? []) : [];

  return (
    <>
      <ProximoPasso passos={passos} />
      {principal ? (
        <ViewTransition name={`evento-${principal.id}`} share="morph" default="none">
          <Link href={`/organizador/eventos/${principal.id}`} className="comprime flex flex-col gap-1 rounded-3xl bg-combina-dark p-6 text-white shadow-marca transition-shadow hover:shadow-dropdown">
            <span className="text-xs font-bold text-white/70">Seu próximo evento</span>
            <span className="text-2xl font-extrabold tracking-[-0.4px]">{principal.nome}</span>
            <span className="text-4xl font-extrabold leading-10 tracking-[-0.8px] text-combina-primary-light">
              {diasAte(principal.data) === 0 ? 'É hoje!' : diasAte(principal.data) === 1 ? 'Falta 1 dia' : <>Faltam <Contador valor={diasAte(principal.data)} /> dias</>}
            </span>
            <span className="text-sm text-white/70">{formatarData(principal.data)} · {principal.cidade}/{principal.uf}. Toque para ver a jornada.</span>
          </Link>
        </ViewTransition>
      ) : null}

      <section aria-label="Categorias" className="flex flex-col gap-3">
        <h2 className="text-xl font-extrabold tracking-[-0.3px]">O que você precisa?</h2>
        <Carrossel rotulo="Categorias" classe="-mx-4 md:mx-0" classeLista="px-4 pb-2 md:grid md:grid-cols-5 md:overflow-visible md:px-0 lg:grid-cols-9">
          {(Object.entries(CATEGORIAS) as Array<[keyof typeof CATEGORIAS, string]>).map(([chave, rotulo], i) => (
            <li key={chave} className="anim-entrar w-24 md:w-auto" style={{ ['--i' as string]: i }}>
              <Link href={`/organizador/marketplace?categoria=${chave}`} className="comprime flex min-h-11 flex-col items-center gap-1 rounded-2xl bg-combina-surface p-3 text-center text-xs font-bold shadow-card transition-shadow hover:shadow-marca">
                <IlustracaoCategoria categoria={chave} className="size-12" />
                {rotulo}
              </Link>
            </li>
          ))}
        </Carrossel>
      </section>

      {local ? (
        <section aria-label={`Perto de você: ${local.rotulo}`} className="flex flex-col gap-3">
          <h2 className="text-xl font-extrabold tracking-[-0.3px]">Perto de você <span className="text-base font-semibold text-combina-text-muted">· {local.rotulo}</span></h2>
          {perto.length === 0 ? (
            <Vazio icone="busca">Ainda não há fornecedores atendendo {local.rotulo}.</Vazio>
          ) : (
            <Carrossel rotulo={`Fornecedores perto de você em ${local.rotulo}`} classe="-mx-4 md:mx-0" classeLista="px-4 pb-2 md:px-0">
              {perto.map((f, i) => (
                <li key={f.id} className="anim-entrar w-60" style={{ ['--i' as string]: i }}>
                  <Link href={`/organizador/marketplace/${f.id}`} className="comprime flex h-full flex-col overflow-hidden rounded-2xl bg-combina-surface shadow-card transition-shadow hover:shadow-marca">
                    <span className="relative flex h-28 items-center justify-center bg-combina-primary-light">
                      {f.capaUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- rota própria, já otimizada pela API
                        <img src={f.capaUrl} alt="" loading="lazy" width={1920} height={640} className="absolute inset-0 size-full object-cover" />
                      ) : (
                        <IlustracaoCategoria categoria={f.servicos[0]?.categoria ?? 'OUTROS'} className="size-20" />
                      )}
                    </span>
                    <span className="flex flex-col gap-0.5 p-3">
                      <span className="truncate font-extrabold">{f.nomeComercial}</span>
                      <span className="text-xs text-combina-text-muted">
                        {f.notaMedia === null || f.notaMedia === undefined ? 'Novo' : `★ ${f.notaMedia.toFixed(1).replace('.', ',')}`}
                        {f.distanciaKm !== null && f.distanciaKm !== undefined ? ` · ${rotuloDistancia(f.distanciaKm)}` : ''}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </Carrossel>
          )}
        </section>
      ) : (
        <Link href="/localizacao?voltar=/painel" className="comprime flex min-h-12 items-center gap-3 rounded-2xl bg-combina-surface px-4 py-3 text-sm font-bold shadow-card transition-shadow hover:shadow-marca">
          <Icone nome="pino" className="text-combina-primary" /> Escolha a sua cidade para ver fornecedores perto de você
        </Link>
      )}

      {pecaDeNovo.length > 0 ? (
        <section aria-label="Peça de novo" className="flex flex-col gap-3">
          <h2 className="text-xl font-extrabold tracking-[-0.3px]">Peça de novo</h2>
          <Carrossel rotulo="Fornecedores já contratados por você" classe="-mx-4 md:mx-0" classeLista="px-4 pb-2 md:px-0">
            {pecaDeNovo.map((f, i) => (
              <li key={f.id} className="anim-entrar w-60" style={{ ['--i' as string]: i }}>
                <Link href={`/organizador/marketplace/${f.id}`} className="comprime flex h-full flex-col overflow-hidden rounded-2xl bg-combina-surface shadow-card transition-shadow hover:shadow-marca">
                  <span className="relative flex h-28 items-center justify-center bg-combina-primary-light">
                    {f.capaUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={f.capaUrl} alt="" loading="lazy" width={1920} height={640} className="absolute inset-0 size-full object-cover" />
                    ) : (
                      <IlustracaoCategoria categoria={f.servicos?.[0]?.categoria ?? 'OUTROS'} className="size-20" />
                    )}
                  </span>
                  <span className="flex flex-col gap-0.5 p-3">
                    <span className="truncate font-extrabold">{f.nomeComercial}</span>
                    <span className="text-xs text-combina-text-muted">
                      {f.notaMedia === null || f.notaMedia === undefined ? 'Fornecedor parceiro' : `★ ${Number(f.notaMedia).toFixed(1).replace('.', ',')}`}
                      {` · ${f.cidade}/${f.uf}`}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </Carrossel>
        </section>
      ) : null}

      {favoritosPerto.length > 0 ? (
        <section aria-label="Seus favoritos perto" className="flex flex-col gap-3">
          <h2 className="text-xl font-extrabold tracking-[-0.3px]">Seus favoritos perto</h2>
          <Carrossel rotulo="Seus favoritos que atendem a sua região" classe="-mx-4 md:mx-0" classeLista="px-4 pb-2 md:px-0">
            {favoritosPerto.map((f, i) => (
              <li key={f.id} className="anim-entrar w-60" style={{ ['--i' as string]: i }}>
                <Link href={`/organizador/marketplace/${f.id}`} className="comprime flex h-full flex-col overflow-hidden rounded-2xl bg-combina-surface shadow-card transition-shadow hover:shadow-marca">
                  <span className="relative flex h-28 items-center justify-center bg-combina-primary-light">
                    {f.capaUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={f.capaUrl} alt="" loading="lazy" width={1920} height={640} className="absolute inset-0 size-full object-cover" />
                    ) : (
                      <IlustracaoCategoria categoria={f.servicos?.[0]?.categoria ?? 'OUTROS'} className="size-20" />
                    )}
                  </span>
                  <span className="flex flex-col gap-0.5 p-3">
                    <span className="truncate font-extrabold">{f.nomeComercial}</span>
                    <span className="text-xs text-combina-text-muted">
                      {f.notaMedia === null || f.notaMedia === undefined ? 'Favorito' : `★ ${Number(f.notaMedia).toFixed(1).replace('.', ',')}`}
                      {` · ${f.cidade}/${f.uf}`}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </Carrossel>
        </section>
      ) : null}

      {aguardandoSinal.length > 0 ? (
        <section aria-label="Sinais a pagar" className="flex flex-col gap-3 rounded-2xl bg-combina-warning-bg p-5">
          <h2 className="text-xl font-extrabold tracking-[-0.3px]">Sinal a pagar ({aguardandoSinal.length})</h2>
          <ul className="flex flex-col gap-2">
            {aguardandoSinal.map((c) => (
              <li key={c.id}>
                <Link href={`/organizador/contratacoes/${c.id}`} className="flex min-h-12 flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold hover:bg-combina-primary-light">
                  <span>{c.evento.nome} · {c.perfilFornecedor.nomeComercial}</span>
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
                  <strong>{c.evento.organizador.nome}</strong> convidou você para a equipe do evento <strong>{c.evento.nome}</strong>{' '}
                  ({formatarData(c.evento.data, false)} · {c.evento.cidade}/{c.evento.uf}).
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

      <Secao titulo="Seus próximos eventos">
        {listaEventos.length === 0 ? (
          <Vazio
            icone="calendario"
            acao={<Link href="/organizador/comecar" className={classeBotao}>Criar o primeiro evento</Link>}
          >
            Você ainda não tem eventos. Crie um para pedir propostas a fornecedores e acompanhar o orçamento.
          </Vazio>
        ) : (
          <>
            <ul className="flex flex-col divide-y divide-combina-border-light">
              {listaEventos.map((e) => (
                <LinhaData key={e.id} href={`/organizador/eventos/${e.id}`} data={e.data} titulo={e.nome} detalhe={`${e.cidade}/${e.uf}${e.convidadosEstimados ? `, ${e.convidadosEstimados} convidados` : ''}`} />
              ))}
            </ul>
            <div className="flex flex-wrap gap-3">
              <Link href="/organizador/eventos/novo" className={classeBotao}>Novo evento</Link>
              <Link href="/organizador/eventos" className={classeBotaoSecundario}>Ver todos</Link>
            </div>
          </>
        )}
      </Secao>

      {listaEquipe.length > 0 ? (
        <Secao titulo="Eventos da equipe">
          <ul className="flex flex-col gap-2">
            {listaEquipe.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <Link href={`/organizador/eventos/${e.id}/tarefas`} className={`${classeLink} font-bold`}>{e.nome}</Link>
                <span className="text-combina-text-muted">{formatarData(e.data, false)} · {e.cidade}/{e.uf} · organizador {e.organizador.nome}</span>
              </li>
            ))}
          </ul>
        </Secao>
      ) : null}
    </>
  );
}

async function InicioFornecedor() {
  const [perfil, pedidos, agendaResp, pacotesResp, bloqueiosResp] = await Promise.all([
    chamarApi<PerfilFornecedor>('/fornecedores/meu-perfil'),
    chamarApi<PaginaApi<Solicitacao>>('/solicitacoes/recebidas', { query: { porPagina: 5 } }),
    chamarApi<AgendaMes>('/fornecedores/agenda', { query: { mes: mesAtual() } }),
    chamarApi<Pacote[]>('/fornecedores/me/pacotes'),
    chamarApi<BloqueioAgendaFornecedor[]>('/fornecedores/me/agenda'),
  ]);
  const agenda = agendaResp.ok ? agendaResp.dados : null;
  const pedidosResp = await chamarApi<PedidoMudancaData[]>('/fornecedores/pedidos-mudanca-data', { query: { situacao: 'PENDENTE' } });
  const pedidosData = (pedidosResp.ok ? (pedidosResp.dados ?? []) : []).filter((p) => p.solicitacaoMudanca.status === 'PENDENTE').slice(0, 5);
  const preReservas = agenda?.contratacoes.filter((c) => c.status === 'PRE_RESERVADA').length ?? 0;
  const meuPerfil = perfil.ok ? perfil.dados : null;
  const lista = pedidos.ok ? (pedidos.dados?.dados ?? []) : [];
  const pendentes = lista.filter((s) => s.status === 'PENDENTE').length;

  return (
    <>
      {/* Onboarding curto (só com loja criada e se as consultas responderam: sem dado, não cobra nada). */}
      {meuPerfil && pacotesResp.ok && bloqueiosResp.ok ? (
        <LojaPronta
          temMarca={Boolean(meuPerfil.logoUrl && meuPerfil.capaUrl)}
          temPacote={(pacotesResp.dados ?? []).length > 0}
          temAgenda={(bloqueiosResp.dados ?? []).some((b) => b.origem === 'MANUAL')}
        />
      ) : null}
      {meuPerfil ? (
        <section aria-label="Resumo de hoje" className="relative overflow-hidden rounded-[28px] bg-combina-dark-surface p-6 text-white md:p-8">
          <svg aria-hidden="true" viewBox="0 0 200 120" className="pointer-events-none absolute -right-10 -top-6 w-64 opacity-40 md:opacity-70" fill="none">
            <circle cx="80" cy="60" r="46" fill="var(--color-combina-primary)" opacity="0.5" />
            <circle cx="122" cy="60" r="42" stroke="#fff" strokeOpacity="0.25" strokeWidth="8" />
          </svg>
          <div className="relative flex flex-col gap-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-extrabold">{meuPerfil.nomeComercial}</span>
              <Selo cor={COR_APROVACAO[meuPerfil.statusAprovacao]}>{STATUS_APROVACAO[meuPerfil.statusAprovacao]}</Selo>
            </div>
            <dl className="grid grid-cols-3 gap-3 md:max-w-xl">
              {([
                [String(pendentes), pendentes === 1 ? 'pedido espera proposta' : 'pedidos esperam proposta'],
                [String(preReservas), preReservas === 1 ? 'data pré-reservada' : 'datas pré-reservadas'],
                [agenda ? (agenda.disponivelHoje ? 'Livre' : 'Ocupado') : '—', 'hoje na agenda'],
              ] as const).map(([valor, rotulo]) => (
                <div key={rotulo} className="flex flex-col-reverse justify-end gap-1">
                  <dt className="text-sm leading-5 text-white/80">{rotulo}</dt>
                  <dd className="text-[30px] font-extrabold leading-9 tracking-[-0.8px] tabular-nums md:text-[40px] md:leading-[44px]">{valor}</dd>
                </div>
              ))}
            </dl>
            {meuPerfil.statusAprovacao === 'PENDENTE' ? (
              <p className="max-w-prose text-sm text-white/90">Seu perfil está em análise. Você só aparece para os organizadores depois de aprovado.</p>
            ) : null}
            <div className="flex flex-wrap gap-3">
              {pendentes > 0 ? (
                <Link href="/fornecedor/solicitacoes" className={classeBotao}>Responder pedidos</Link>
              ) : (
                <Link href="/fornecedor/agenda" className={classeBotao}>Abrir agenda</Link>
              )}
              <Link href="/fornecedor/perfil" className="inline-flex min-h-12 items-center justify-center rounded-full border-[1.5px] border-white/40 px-6 font-bold text-white hover:bg-white/10">Editar loja</Link>
            </div>
          </div>
        </section>
      ) : (
        <Secao titulo="Sua loja">
          <Vazio icone="loja" acao={<Link href="/fornecedor/perfil" className={classeBotao}>Criar minha loja</Link>}>
            Você ainda não criou o perfil da sua loja. Preencha para ser enviado à aprovação.
          </Vazio>
        </Secao>
      )}

      <Secao
        titulo="Pedidos recentes"
        descricao={pendentes > 0 ? `${pendentes} ${pendentes === 1 ? 'espera' : 'esperam'} a sua proposta.` : undefined}
        acao={lista.length > 0 ? <Link href="/fornecedor/solicitacoes" className={`${classeLink} inline-flex min-h-11 items-center text-sm`}>Ver todos</Link> : undefined}
      >
        {lista.length === 0 ? (
          <Vazio icone="documento">Nenhum pedido recebido ainda. Perfis aprovados e com serviços cadastrados aparecem para os organizadores.</Vazio>
        ) : (
          <ul className="flex flex-col divide-y divide-combina-border-light">
            {lista.map((s) => (
              <LinhaData
                key={s.id}
                href={`/fornecedor/solicitacoes/${s.id}`}
                data={s.evento.data}
                titulo={s.evento.nome}
                detalhe={`${s.evento.organizador?.nome ?? 'Organizador'}, ${s.evento.cidade}/${s.evento.uf}`}
                fim={<Selo cor={s.status === 'PENDENTE' ? 'amarelo' : 'azul'}>{STATUS_SOLICITACAO[s.status]}</Selo>}
              />
            ))}
          </ul>
        )}
      </Secao>

      {pedidosData.length > 0 ? (
        <section aria-label="Pedidos de mudança de data" className="flex flex-col gap-3 rounded-2xl bg-combina-warning-bg p-5">
          <h2 className="text-xl font-extrabold tracking-[-0.3px]">Pedidos de mudança de data ({pedidosData.length})</h2>
          <ul className="flex flex-col gap-2">
            {pedidosData.map((p) => (
              <li key={p.id}>
                <Link href={`/fornecedor/pedidos-mudanca-data/${p.id}`} className="flex min-h-12 flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-4 py-3 text-sm font-bold hover:bg-combina-primary-light">
                  <span>{p.solicitacaoMudanca.evento.nome}: nova data {formatarData(p.solicitacaoMudanca.novaDataProposta, false)}</span>
                  <span className="text-xs font-semibold text-combina-text-muted">responder até {formatarData(p.solicitacaoMudanca.prazoRespostaEm)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Secao titulo="Seu negócio">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {([
            ['/fornecedor/agenda', 'Agenda', 'Bloqueie datas e veja as contratações do mês.', 'calendario'],
            ['/fornecedor/pacotes', 'Pacotes', 'O que você vende, com preço "a partir de".', 'caixa'],
            ['/fornecedor/metricas', 'Métricas', 'Visitas, pedidos, respostas e faturamento.', 'grafico'],
            ['/fornecedor/financeiro', 'Financeiro', 'Repasses previstos e pagamentos recebidos.', 'carteira'],
            ['/fornecedor/avaliacoes', 'Avaliações', 'Notas por critério e as suas respostas.', 'estrela'],
            ['/fornecedor/verificacao', 'Selo Verificado', 'Mostre que a sua empresa foi conferida.', 'escudo'],
          ] as const).map(([href, rotulo, texto, icone]) => (
            <li key={href}>
              <Link href={href} className="group flex h-full items-start gap-3 rounded-2xl bg-combina-background p-4 transition-colors hover:bg-combina-primary-light">
                <span aria-hidden="true" className={ATALHO_ICONE}><Icone nome={icone} tamanho={18} /></span>
                <span className="flex flex-col gap-0.5">
                  <span className="font-extrabold group-hover:underline">{rotulo}</span>
                  <span className="text-sm leading-5 text-combina-text-muted">{texto}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Secao>
    </>
  );
}
