import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Dados, Secao, Selo, Vazio, classeBotaoSecundario, classeLink } from '@/components/ui/blocos';
import { cancelarEvento } from '@/features/eventos/actions';
import { AbasEvento } from '@/features/eventos/contexto';
import { JornadaEvento } from '@/features/eventos/jornada';
import { STATUS_SOLICITACAO, formatarBRL, formatarData } from '@/lib/formatar';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { Contratacao, Evento, Pagina as PaginaApi, Solicitacao, Tarefa } from '@/types/dominio';

export default async function DetalheEvento({ params }: { params: Promise<{ id: string }> }) {
  const id = exigirUuid((await params).id);
  const [evento, solicitacoes, contratacoes, tarefas] = await Promise.all([
    buscar<Evento>(`/eventos/${id}`),
    buscar<PaginaApi<Solicitacao>>('/solicitacoes/enviadas', { query: { eventoId: id, porPagina: 50 } }),
    buscar<PaginaApi<Contratacao>>('/contratacoes', { query: { porPagina: 50 } }),
    buscar<Tarefa[]>(`/eventos/${id}/tarefas`),
  ]);
  const doEvento = contratacoes.dados.filter((c) => c.eventoId === id);
  const ativo = evento.status === 'ATIVO';

  return (
    <Pagina
      titulo={evento.nome}
      acoes={ativo ? <Link href={`/organizador/eventos/${id}/editar`} className={classeBotaoSecundario}>Editar</Link> : undefined}
    >
      <AbasEvento evento={{ id, nome: evento.nome, status: evento.status, souDono: true }} atual="resumo" />

      {ativo ? <JornadaEvento evento={evento} tarefas={tarefas} contratacoes={doEvento} solicitacoes={solicitacoes.dados} /> : null}

      <Secao titulo="Detalhes">
        <Dados
          itens={[
            ['Situação', <Selo key="s" cor={ativo ? 'verde' : 'cinza'}>{ativo ? 'Ativo' : 'Cancelado'}</Selo>],
            ['Data', formatarData(evento.data)],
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

      <Secao titulo="Solicitações enviadas">
        {solicitacoes.dados.length === 0 ? (
          <Vazio>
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

      <Secao titulo="Contratações">
        {doEvento.length === 0 ? (
          <Vazio>Nenhum fornecedor contratado para este evento ainda.</Vazio>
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
