import Link from 'next/link';
import { Pagina } from '@/components/layout/pagina';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { Secao, Selo, Vazio, classeLink } from '@/components/ui/blocos';
import { ItemAnimado, ListaAnimada } from '@/components/ui/lista-animada';
import { AbasEvento, BotaoSairDaEquipe, contextoEvento, pessoasDoEvento } from '@/features/eventos/contexto';
import { criarTarefa, excluirTarefa, mudarStatusTarefa } from '@/features/tarefas/actions';
import { FormTarefa } from '@/features/tarefas/formularios';
import { STATUS_TAREFA, formatarData } from '@/lib/formatar';
import { buscar } from '@/lib/servidor';
import type { StatusTarefa, Tarefa } from '@/types/dominio';

const COR: Record<StatusTarefa, 'cinza' | 'amarelo' | 'verde'> = { PENDENTE: 'cinza', EM_ANDAMENTO: 'amarelo', CONCLUIDA: 'verde' };
const PROXIMA: Record<StatusTarefa, Array<[StatusTarefa, string]>> = {
  PENDENTE: [['EM_ANDAMENTO', 'Iniciar'], ['CONCLUIDA', 'Concluir']],
  EM_ANDAMENTO: [['CONCLUIDA', 'Concluir'], ['PENDENTE', 'Voltar para pendente']],
  CONCLUIDA: [['PENDENTE', 'Reabrir']],
};

export default async function Tarefas({ params }: { params: Promise<{ id: string }> }) {
  const evento = await contextoEvento((await params).id);
  const [tarefas, pessoas] = await Promise.all([buscar<Tarefa[]>(`/eventos/${evento.id}/tarefas`), pessoasDoEvento(evento.id)]);
  const ativo = evento.status === 'ATIVO';
  const feitas = tarefas.filter((t) => t.status === 'CONCLUIDA').length;

  return (
    <Pagina titulo={`Tarefas: ${evento.nome}`}>
      <AbasEvento evento={evento} atual="tarefas" />
      {!evento.souDono ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-combina-text-muted">Você faz parte da equipe deste evento: pode ver e editar tarefas e cronograma.</p>
          <BotaoSairDaEquipe evento={evento} />
        </div>
      ) : null}

      <Secao titulo={`Checklist (${feitas} de ${tarefas.length} concluídas)`}>
        {tarefas.length === 0 ? (
          <Vazio icone="check">Nenhuma tarefa ainda. Adicione a primeira abaixo.</Vazio>
        ) : (
          <ListaAnimada className="flex flex-col gap-3">
            {tarefas.map((t, i) => (
              <ItemAnimado key={t.id} indice={i} className="flex flex-col gap-2 border-b border-combina-border-light bg-combina-surface pb-3 last:border-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className={`font-medium ${t.status === 'CONCLUIDA' ? 'text-combina-text-muted line-through' : ''}`}>{t.titulo}</p>
                  <Selo cor={COR[t.status]}>{STATUS_TAREFA[t.status]}</Selo>
                </div>
                {t.descricao ? <p className="text-sm">{t.descricao}</p> : null}
                <p className="text-sm text-combina-text-muted">
                  {t.prazo ? `Prazo ${formatarData(t.prazo, false)}` : 'Sem prazo'} · {t.responsavelUsuario ? `Responsável: ${t.responsavelUsuario.nome}` : 'Sem responsável'}
                </p>
                {ativo ? (
                  <div className="flex flex-wrap items-start gap-3">
                    {PROXIMA[t.status].map(([novo, rotulo]) => (
                      <AcaoConfirmada key={novo} acao={mudarStatusTarefa.bind(null, evento.id, t.id, novo)} rotulo={rotulo} />
                    ))}
                    <Link href={`/organizador/eventos/${evento.id}/tarefas/${t.id}`} className={`${classeLink} py-2`}>Editar</Link>
                    <AcaoConfirmada acao={excluirTarefa.bind(null, evento.id, t.id)} rotulo="Excluir" perigo confirmacao="Excluir esta tarefa?" />
                  </div>
                ) : null}
              </ItemAnimado>
            ))}
          </ListaAnimada>
        )}
      </Secao>

      {ativo ? (
        <Secao titulo="Nova tarefa">
          <FormTarefa acao={criarTarefa.bind(null, evento.id)} enviar="Adicionar tarefa" pessoas={pessoas} />
        </Secao>
      ) : null}
    </Pagina>
  );
}
