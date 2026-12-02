import { LojaPronta } from '@/features/onboarding/loja-pronta';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Cabecalho, MENUS, Pagina } from '@/components/layout/pagina';
import { InicioOrganizador } from '@/features/inicio/inicio-organizador';
import { Secao, Selo, Vazio, classeBotao, classeLink } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { ContinuarDeOndeParou } from '@/components/layout/continuar';
import { BoasVindas } from '@/components/layout/boas-vindas';
import { chamarApi } from '@/lib/api';
import { STATUS_APROVACAO, STATUS_SOLICITACAO, formatarData, mesAtual } from '@/lib/formatar';
import { exigirUsuario } from '@/lib/servidor';
import type { AgendaMes, PedidoMudancaData, Pagina as PaginaApi, PerfilFornecedor, Solicitacao, BloqueioAgendaFornecedor, Pacote } from '@/types/dominio';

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

  // O organizador tem o Início no formato dos apps de entrega (topo com o bairro, busca grande, vitrine).
  if (usuario.perfil === 'ORGANIZADOR') {
    return (
      <div data-perfil="organizador" className="min-h-dvh">
        <Cabecalho usuario={usuario} inicio />
        <BoasVindas perfil={usuario.perfil} nome={usuario.nome} />
        <InicioOrganizador primeiroNome={primeiroNome} />
      </div>
    );
  }

  return (
    <div data-perfil="fornecedor" className="min-h-dvh">
      <Cabecalho usuario={usuario} />
      <BoasVindas perfil={usuario.perfil} nome={usuario.nome} />
      <Pagina titulo={`Olá, ${primeiroNome}`}>
        <InicioFornecedor />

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
    </div>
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
            ['/fornecedor/agora', 'Combina Agora', 'Pedidos pra hoje: fila, cardápio e ofertas relâmpago.', 'raio'],
            ['/fornecedor/agenda', 'Agenda', 'Bloqueie datas e veja as contratações do mês.', 'calendario'],
            ['/fornecedor/pacotes', 'Pacotes', 'O que você vende, com preço "a partir de".', 'caixa'],
            ['/fornecedor/combos', 'Combos', 'Junte-se a parceiros num pacote com desconto.', 'sacola'],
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
