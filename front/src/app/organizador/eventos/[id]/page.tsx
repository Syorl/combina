import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { Celebracao } from '@/components/ui/celebracao';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Icone } from '@/components/ui/icones';
import { Dados, Secao, Selo, Vazio, classeBotao, classeBotaoSecundario, classeLink } from '@/components/ui/blocos';
import { cancelarEvento } from '@/features/eventos/actions';
import { AbasEvento } from '@/features/eventos/contexto';
import { JornadaEvento } from '@/features/eventos/jornada';
import { STATUS_SOLICITACAO, formatarBRL, formatarData } from '@/lib/formatar';
import { buscar, exigirUuid } from '@/lib/servidor';
import { chamarApi } from '@/lib/api';
import type { Contratacao, DashboardEvento, Evento, Pagina as PaginaApi, Solicitacao, Tarefa } from '@/types/dominio';

export default async function DetalheEvento({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ dataAlterada?: string; criado?: string }> }) {
  const id = exigirUuid((await params).id);
  const sp = await searchParams;
  const dataAlterada = sp.dataAlterada === '1';
  const criado = sp.criado === '1';
  const [evento, solicitacoes, contratacoes, tarefas] = await Promise.all([
    buscar<Evento>(`/eventos/${id}`),
    buscar<PaginaApi<Solicitacao>>('/solicitacoes/enviadas', { query: { eventoId: id, porPagina: 50 } }),
    buscar<PaginaApi<Contratacao>>('/contratacoes', { query: { porPagina: 50 } }),
    buscar<Tarefa[]>(`/eventos/${id}/tarefas`),
  ]);
  // Resumo consolidado vindo da API; se falhar, a jornada continua com o que a página já carregou.
  const dashResp = await chamarApi<DashboardEvento>(`/eventos/${id}/dashboard`);
  const dash = dashResp.ok ? dashResp.dados : null;
  const doEvento = contratacoes.dados.filter((c) => c.eventoId === id);
  const ativo = evento.status === 'ATIVO';
  const comparaveis = solicitacoes.dados.flatMap((s) => s.propostas.filter((p) => p.status === 'ENVIADA').map((p) => ({ id: p.id, valor: p.valor, fornecedor: s.perfilFornecedor?.nomeComercial ?? 'Fornecedor' })));

  return (
    <Pagina
      titulo={evento.nome}
      acoes={ativo ? (
        <span className="flex flex-wrap gap-2">
          <Link href={`/organizador/eventos/${id}/mudar-data`} className={classeBotaoSecundario}>Mudar a data</Link>
          <Link href={`/organizador/eventos/${id}/editar`} className={classeBotaoSecundario}>Editar</Link>
        </span>
      ) : undefined}
    >
      <AbasEvento evento={{ id, nome: evento.nome, status: evento.status, souDono: true }} atual="resumo" />
      {dataAlterada ? <Celebracao titulo="Data alterada!" texto="Os fornecedores foram avisados da nova data." /> : null}
      {criado ? <Celebracao titulo="Evento criado!" texto="Agora é escolher os fornecedores: a jornada abaixo mostra o próximo passo." /> : null}

      {ativo ? <JornadaEvento evento={evento} tarefas={tarefas} contratacoes={doEvento} solicitacoes={solicitacoes.dados} dash={dash} /> : null}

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
          <AcaoConfirmada
            acao={cancelarEvento.bind(null, id)}
            rotulo="Cancelar evento"
            perigo
            confirmacao="Cancelar este evento? Esta ação não pode ser desfeita."
          />
        ) : null}
      </Secao>

      {ativo ? (
        <Link href={`/organizador/marketplace?eventoId=${id}`} className={`${classeBotao} self-start`}>
          <Icone nome="busca" tamanho={18} /> Buscar fornecedores perto do evento
        </Link>
      ) : null}

      <Secao titulo="Solicitações enviadas">
        {solicitacoes.dados.length === 0 ? (
          <Vazio icone="documento">
            Nenhuma solicitação neste evento. <Link href="/organizador/marketplace" className={classeLink}>Buscar fornecedores</Link>.
          </Vazio>
        ) : (
          <ul className="flex flex-col gap-2">
            {solicitacoes.dados.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2">
                <Link href={`/organizador/solicitacoes/${s.id}`} className={classeLink}>
                  {s.perfilFornecedor?.nomeComercial ?? 'Fornecedor'}
                </Link>
                <Selo cor="azul">{STATUS_SOLICITACAO[s.status]}</Selo>
              </li>
            ))}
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
                  <input type="checkbox" name="ids" value={c.id} className="size-5 accent-[var(--color-combina-primary)]" />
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
          <ul className="flex flex-col gap-2">
            {doEvento.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2">
                <Link href={`/organizador/contratacoes/${c.id}`} className={classeLink}>{c.perfilFornecedor.nomeComercial}</Link>
                <span className="text-sm">{formatarBRL(c.valor)}</span>
              </li>
            ))}
          </ul>
        )}
      </Secao>
    </Pagina>
  );
}
