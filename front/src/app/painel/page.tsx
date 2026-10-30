import Link from 'next/link';
import { Cabecalho, MENUS, Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Dados, Secao, Selo, Vazio, classeBotao, classeBotaoSecundario, classeLink } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { aceitarConvite, recusarConvite } from '@/features/equipe/actions';
import { chamarApi } from '@/lib/api';
import { STATUS_APROVACAO, STATUS_SOLICITACAO, formatarBRL, formatarData, mesAtual } from '@/lib/formatar';
import { exigirUsuario } from '@/lib/servidor';
import type {
  AgendaMes,
  ConvitePendente,
  Contratacao,
  MeusCreditos,
  Evento,
  EventoDaEquipe,
  Pagina as PaginaApi,
  PerfilFornecedor,
  ResumoAdmin,
  Solicitacao,
} from '@/types/dominio';

const COR_APROVACAO = { PENDENTE: 'amarelo', APROVADO: 'verde', REJEITADO: 'vermelho', SUSPENSO: 'vermelho' } as const;

/** Início: cada perfil vê o que tem para fazer agora. Listas que falham ficam vazias, sem derrubar a página. */
export default async function Painel() {
  const usuario = await exigirUsuario();
  const primeiroNome = usuario.nome.split(' ')[0];
  const atalhos = MENUS[usuario.perfil].filter((item) => item.href !== '/painel');

  return (
    <>
      <Cabecalho usuario={usuario} />
      <Pagina titulo={`Olá, ${primeiroNome}`}>
        {usuario.perfil === 'ORGANIZADOR' ? <InicioOrganizador /> : null}
        {usuario.perfil === 'FORNECEDOR' ? <InicioFornecedor /> : null}
        {usuario.perfil === 'ADMIN' ? <InicioAdmin /> : null}

        <Secao titulo="Atalhos">
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {atalhos.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="flex min-h-12 items-center gap-3 rounded-xl bg-combina-background px-4 py-3 text-sm font-bold text-combina-dark transition-colors hover:bg-combina-primary-light hover:text-combina-primary-dark">
                  <Icone nome={item.icone} tamanho={18} />
                  {item.rotulo}
                </Link>
              </li>
            ))}
            {usuario.perfil !== 'ADMIN' ? (
              <li>
                <Link href="/denuncias" className="flex min-h-12 items-center gap-3 rounded-xl bg-combina-background px-4 py-3 text-sm font-bold text-combina-dark transition-colors hover:bg-combina-primary-light hover:text-combina-primary-dark">
                  <Icone nome="alerta" tamanho={18} />
                  Minhas denúncias
                </Link>
              </li>
            ) : null}
          </ul>
        </Secao>

        <Secao titulo="Sua conta">
          <Dados itens={[['Nome', usuario.nome], ['E-mail', usuario.email]]} />
          <Link href="/conta/senha" className={`${classeLink} inline-flex min-h-11 items-center`}>Alterar senha</Link>
        </Secao>
      </Pagina>
    </>
  );
}

async function InicioOrganizador() {
  const [convites, daEquipe, eventos, creditos, contratacoes] = await Promise.all([
    chamarApi<ConvitePendente[]>('/convites'),
    chamarApi<EventoDaEquipe[]>('/eventos/equipe'),
    chamarApi<PaginaApi<Evento>>('/eventos', { query: { porPagina: 3 } }),
    chamarApi<MeusCreditos>('/contratacoes/meus-creditos'),
    chamarApi<PaginaApi<Contratacao>>('/contratacoes', { query: { porPagina: 20 } }),
  ]);
  const saldoCredito = creditos.ok ? creditos.dados?.saldoDisponivel : undefined;
  const aguardandoSinal = (contratacoes.ok ? (contratacoes.dados?.dados ?? []) : []).filter(
    (c) => c.status === 'PRE_RESERVADA' && c.preReservaExpiraEm && new Date(c.preReservaExpiraEm) > new Date(),
  );
  const listaConvites = convites.ok ? (convites.dados ?? []) : [];
  const listaEquipe = daEquipe.ok ? (daEquipe.dados ?? []) : [];
  const listaEventos = eventos.ok ? (eventos.dados?.dados ?? []) : [];

  return (
    <>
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
            acao={<Link href="/organizador/eventos/novo" className={classeBotao}>Criar o primeiro evento</Link>}
          >
            Você ainda não tem eventos. Crie um para pedir propostas a fornecedores e acompanhar o orçamento.
          </Vazio>
        ) : (
          <>
            <ul className="flex flex-col gap-2">
              {listaEventos.map((e) => (
                <li key={e.id}>
                  <Link href={`/organizador/eventos/${e.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-combina-background px-4 py-3 hover:bg-combina-primary-light">
                    <span className="font-bold">{e.nome}</span>
                    <span className="text-sm text-combina-text-muted">{formatarData(e.data, false)} · {e.cidade}/{e.uf}</span>
                  </Link>
                </li>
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
  const [perfil, pedidos, agendaResp] = await Promise.all([
    chamarApi<PerfilFornecedor>('/fornecedores/meu-perfil'),
    chamarApi<PaginaApi<Solicitacao>>('/solicitacoes/recebidas', { query: { porPagina: 5 } }),
    chamarApi<AgendaMes>('/fornecedores/agenda', { query: { mes: mesAtual() } }),
  ]);
  const agenda = agendaResp.ok ? agendaResp.dados : null;
  const preReservas = agenda?.contratacoes.filter((c) => c.status === 'PRE_RESERVADA').length ?? 0;
  const meuPerfil = perfil.ok ? perfil.dados : null;
  const lista = pedidos.ok ? (pedidos.dados?.dados ?? []) : [];
  const pendentes = lista.filter((s) => s.status === 'PENDENTE').length;

  return (
    <>
      <Secao titulo="Sua loja">
        {meuPerfil ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-lg font-extrabold">{meuPerfil.nomeComercial}</span>
              <Selo cor={COR_APROVACAO[meuPerfil.statusAprovacao]}>{STATUS_APROVACAO[meuPerfil.statusAprovacao]}</Selo>
            </div>
            {meuPerfil.statusAprovacao === 'PENDENTE' ? (
              <p className="text-sm text-combina-text-subtle">Seu perfil está em análise. Você só aparece para os organizadores depois de aprovado.</p>
            ) : null}
            <Link href="/fornecedor/perfil" className={classeBotaoSecundario}>Editar loja</Link>
          </>
        ) : (
          <Vazio icone="loja" acao={<Link href="/fornecedor/perfil" className={classeBotao}>Criar minha loja</Link>}>
            Você ainda não criou o perfil da sua loja. Preencha para ser enviado à aprovação.
          </Vazio>
        )}
      </Secao>

      {meuPerfil && agenda ? (
        <Secao titulo="Agenda">
          <p className="text-sm">
            {agenda.disponivelHoje ? 'Você está disponível hoje.' : 'Você está marcado como indisponível hoje.'}{' '}
            {preReservas > 0 ? `${preReservas} ${preReservas === 1 ? 'data pré-reservada aguarda' : 'datas pré-reservadas aguardam'} o sinal do organizador neste mês.` : 'Nenhuma pré-reserva aguardando sinal neste mês.'}
          </p>
          <Link href="/fornecedor/agenda" className={classeBotaoSecundario}>Abrir agenda</Link>
        </Secao>
      ) : null}

      <Secao titulo={`Pedidos recentes${pendentes > 0 ? ` (${pendentes} aguardando proposta)` : ''}`}>
        {lista.length === 0 ? (
          <Vazio icone="documento">Nenhum pedido recebido ainda. Perfis aprovados e com serviços cadastrados aparecem para os organizadores.</Vazio>
        ) : (
          <ul className="flex flex-col gap-2">
            {lista.map((s) => (
              <li key={s.id}>
                <Link href={`/fornecedor/solicitacoes/${s.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-combina-background px-4 py-3 hover:bg-combina-primary-light">
                  <span className="font-bold">{s.evento.nome}</span>
                  <Selo cor={s.status === 'PENDENTE' ? 'amarelo' : 'azul'}>{STATUS_SOLICITACAO[s.status]}</Selo>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Secao>
    </>
  );
}

async function InicioAdmin() {
  const resposta = await chamarApi<ResumoAdmin>('/admin/resumo');
  const resumo = resposta.ok ? resposta.dados : null;
  if (!resumo) return <Vazio icone="grafico">Não foi possível carregar o resumo agora.</Vazio>;
  const blocos: Array<[string, number, string?]> = [
    ['Organizadores', resumo.usuariosPorPerfil.ORGANIZADOR ?? 0],
    ['Fornecedores', resumo.usuariosPorPerfil.FORNECEDOR ?? 0],
    ['Fornecedores pendentes', resumo.fornecedoresPorStatus.PENDENTE ?? 0, '/admin/fornecedores'],
    ['Eventos ativos', resumo.eventosAtivos],
    ['Contratações ativas', resumo.contratacoesAtivas],
    ['Denúncias abertas', resumo.denunciasAbertas, '/admin/denuncias'],
  ];
  return (
    <section aria-label="Resumo da plataforma">
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {blocos.map(([rotulo, valor, href]) => {
          const conteudo = (
            <>
              <span className="text-[32px] font-extrabold leading-9 tracking-[-0.6px]">{valor}</span>
              <span className="text-sm font-semibold text-combina-text-muted">{rotulo}</span>
            </>
          );
          return (
            <li key={rotulo}>
              {href ? (
                <Link href={href} className="flex flex-col gap-1 rounded-2xl bg-combina-surface p-5 shadow-card transition-shadow hover:shadow-hover">{conteudo}</Link>
              ) : (
                <div className="flex flex-col gap-1 rounded-2xl bg-combina-surface p-5 shadow-card">{conteudo}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
