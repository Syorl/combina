import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { AcaoDesfazivel } from '@/components/ui/desfazer';
import { Avatar } from '@/components/ui/avatar';
import { Secao, Vazio, classeLink } from '@/components/ui/blocos';
import { Icone } from '@/components/ui/icones';
import { ItemAnimado, ListaAnimada } from '@/components/ui/lista-animada';
import { AbasEvento, BotaoSairDaEquipe, contextoEvento, pessoasDoEvento } from '@/features/eventos/contexto';
import { criarTarefa, excluirTarefa, mudarStatusTarefa } from '@/features/tarefas/actions';
import { FormTarefa } from '@/features/tarefas/formularios';
import { formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { StatusTarefa, Tarefa } from '@/types/dominio';

const PROXIMA: Record<StatusTarefa, Array<[StatusTarefa, string]>> = {
  PENDENTE: [['EM_ANDAMENTO', 'Iniciar'], ['CONCLUIDA', 'Concluir']],
  EM_ANDAMENTO: [['CONCLUIDA', 'Concluir'], ['PENDENTE', 'Voltar para pendente']],
  CONCLUIDA: [['PENDENTE', 'Reabrir']],
};

const MENSAGEM_STATUS: Record<StatusTarefa, string> = {
  PENDENTE: 'Tarefa voltou para pendente.',
  EM_ANDAMENTO: 'Tarefa em andamento.',
  CONCLUIDA: 'Tarefa concluída.',
};

/** Colunas do quadro: o ponto colorido e o nome dizem o estado (não só a cor). */
const COLUNAS: Array<[StatusTarefa, string, string]> = [
  ['PENDENTE', 'Pendentes', 'bg-combina-border-focus'],
  ['EM_ANDAMENTO', 'Em andamento', 'bg-combina-warning-text'],
  ['CONCLUIDA', 'Concluídas', 'bg-combina-success-text'],
];

export default async function Tarefas({ params }: { params: Promise<{ id: string }> }) {
  const evento = await contextoEvento((await params).id);
  const [tarefas, pessoas] = await Promise.all([buscar<Tarefa[]>(`/eventos/${evento.id}/tarefas`), pessoasDoEvento(evento.id)]);
  const ativo = evento.status === 'ATIVO';
  const feitas = tarefas.filter((t) => t.status === 'CONCLUIDA').length;
  const pct = tarefas.length ? Math.round((feitas / tarefas.length) * 100) : 0;
  const agora = new Date().getTime();
  const atrasadas = tarefas.filter((t) => t.status !== 'CONCLUIDA' && t.prazo && new Date(t.prazo).getTime() < agora).length;

  return (
    <Pagina
      trilha={{ nomes: { [`/organizador/eventos/${evento.id}`]: evento.nome }, rotulo: 'Tarefas' }}
      titulo={`Tarefas: ${evento.nome}`}
      descricao={tarefas.length ? `${feitas} de ${tarefas.length} concluídas${atrasadas ? `, ${atrasadas} ${atrasadas === 1 ? 'atrasada' : 'atrasadas'}` : ''}.` : 'O checklist do evento: o que falta fazer, quem cuida e até quando.'}
    >
      <AbasEvento evento={evento} atual="tarefas" />
      {!evento.souDono ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-combina-text-muted">Você faz parte da equipe deste evento: pode ver e editar tarefas e cronograma.</p>
          <BotaoSairDaEquipe evento={evento} />
        </div>
      ) : null}

      {tarefas.length > 0 ? (
        <section aria-label="Progresso" className="flex items-center gap-4 rounded-[24px] bg-combina-surface p-5 shadow-card">
          <span className="text-[32px] font-bold leading-9 tracking-[-0.8px] tabular-nums">{pct}%</span>
          <div className="flex flex-1 flex-col gap-1.5">
            <div role="progressbar" aria-label="Tarefas concluídas" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-3 overflow-hidden rounded-full bg-combina-border-light">
              <div className="h-full rounded-full bg-combina-success-text transition-[width] duration-300" style={{ width: `${pct}%` }} />
            </div>
            <span className="text-sm text-combina-text-muted">{feitas === tarefas.length ? 'Tudo pronto. Bom evento!' : `Faltam ${tarefas.length - feitas}.`}</span>
          </div>
        </section>
      ) : null}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:gap-6 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
        {tarefas.length === 0 ? (
          <Secao titulo="Checklist">
            <Vazio icone="check">Nenhuma tarefa ainda. Comece pelo que tem prazo: reservar o local, pedir os orçamentos, mandar os convites.</Vazio>
          </Secao>
        ) : (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-3">
            {COLUNAS.map(([status, rotulo, ponto]) => {
              const daColuna = tarefas.filter((t) => t.status === status);
              return (
                <section key={status} aria-label={rotulo} className="flex min-w-0 flex-col gap-3 rounded-[24px] bg-combina-background p-3 md:p-4">
                  <h2 className="font-display flex items-center gap-2 px-1 text-[15px] font-bold">
                    <span aria-hidden="true" className={`size-2.5 rounded-full ${ponto}`} />
                    {rotulo}
                    <span className="ml-auto rounded-full bg-combina-surface px-2 py-0.5 text-xs font-bold tabular-nums text-combina-text-muted">{daColuna.length}</span>
                  </h2>
                  {daColuna.length === 0 ? (
                    <p className="rounded-2xl border-[1.5px] border-dashed border-combina-border-focus px-3 py-5 text-center text-sm text-combina-text-muted">Nada aqui.</p>
                  ) : (
                    <ListaAnimada className="flex flex-col gap-2.5">
                      {daColuna.map((t, i) => {
                        const atrasada = t.status !== 'CONCLUIDA' && t.prazo && new Date(t.prazo).getTime() < agora;
                        return (
                          <ItemAnimado key={t.id} indice={i} className="flex flex-col gap-2 rounded-2xl bg-combina-surface p-3.5 shadow-card">
                            <p className={`font-bold leading-6 ${t.status === 'CONCLUIDA' ? 'text-combina-text-muted line-through' : ''}`}>{t.titulo}</p>
                            {t.descricao ? <p className="line-clamp-3 text-sm leading-5 text-combina-text-subtle">{t.descricao}</p> : null}
                            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 ${atrasada ? 'bg-combina-danger-bg text-combina-danger-text' : 'bg-combina-background text-combina-text-subtle'}`}>
                                <Icone nome="calendario" tamanho={12} />
                                {t.prazo ? `${atrasada ? 'Atrasada: ' : ''}${formatarData(t.prazo, false)}` : 'Sem prazo'}
                              </span>
                              {t.responsavelUsuario ? (
                                <span className="inline-flex items-center gap-1.5 text-combina-text-subtle">
                                  <Avatar nome={t.responsavelUsuario.nome} tamanho="size-6 text-[10px]" />
                                  {t.responsavelUsuario.nome.split(' ')[0]}
                                </span>
                              ) : null}
                            </div>
                            {ativo ? (
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-combina-border-light pt-2 text-sm">
                                {PROXIMA[t.status].map(([novo, rotuloAcao]) => (
                                  <AcaoDesfazivel key={novo} acao={mudarStatusTarefa.bind(null, evento.id, t.id, novo)} inversa={mudarStatusTarefa.bind(null, evento.id, t.id, t.status)} rotulo={rotuloAcao} mensagem={MENSAGEM_STATUS[novo]} />
                                ))}
                                <Link href={`/organizador/eventos/${evento.id}/tarefas/${t.id}`} className={`${classeLink} inline-flex min-h-11 min-w-11 items-center justify-center px-1.5`}>Editar</Link>
                                <AcaoConfirmada acao={excluirTarefa.bind(null, evento.id, t.id)} rotulo="Excluir" perigo confirmacao={`Excluir a tarefa "${t.titulo}"?`} />
                              </div>
                            ) : null}
                          </ItemAnimado>
                        );
                      })}
                    </ListaAnimada>
                  )}
                </section>
              );
            })}
          </div>
        )}

        {ativo ? (
          <Secao titulo="Nova tarefa" tom="destaque">
            <FormTarefa acao={criarTarefa.bind(null, evento.id)} enviar="Adicionar tarefa" pessoas={pessoas} />
          </Secao>
        ) : null}
      </div>
    </Pagina>
  );
}
