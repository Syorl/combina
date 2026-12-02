import Link from 'next/link';
import { ViewTransition } from 'react';
import { notFound } from 'next/navigation';
import { AcaoConfirmada } from '@/components/ui/acao-confirmada';
import { chamarApi } from '@/lib/api';
import { sairDaEquipe } from '@/features/equipe/actions';
import { buscar, exigirUuid } from '@/lib/servidor';
import type { EquipeEvento, Evento, EventoDaEquipe } from '@/types/dominio';

export interface ContextoEvento {
  id: string;
  nome: string;
  status: 'ATIVO' | 'CANCELADO';
  souDono: boolean;
}

/**
 * Descobre se o usuário é o dono (GET /eventos/:id) ou membro ativo (lista de eventos da equipe).
 * Qualquer outra pessoa recebe 404, como na API.
 */
export async function contextoEvento(idBruto: string): Promise<ContextoEvento> {
  const id = exigirUuid(idBruto);
  const comoDono = await chamarApi<Evento>(`/eventos/${id}`);
  if (comoDono.ok && comoDono.dados) {
    return { id, nome: comoDono.dados.nome, status: comoDono.dados.status, souDono: true };
  }
  if (comoDono.status === 401) throw new Error('Sessão expirada');
  const daEquipe = await chamarApi<EventoDaEquipe[]>('/eventos/equipe');
  const evento = daEquipe.ok ? daEquipe.dados?.find((e) => e.id === id) : undefined;
  if (!evento) notFound();
  return { id, nome: evento.nome, status: evento.status, souDono: false };
}

const foco = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-combina-primary';

type Aba = 'resumo' | 'orcamento' | 'tarefas' | 'cronograma' | 'convidados' | 'checkin' | 'equipe' | 'moodboard';

/** Abas do evento: o dono vê todas; o membro vê Moodboard (só leitura), Tarefas, Cronograma, Convidados e Check-in. */
export function AbasEvento({ evento, atual }: { evento: ContextoEvento; atual: Aba }) {
  const abas: Array<[Aba, string, string]> = evento.souDono
    ? [
        ['resumo', 'Resumo', ''],
        ['moodboard', 'Moodboard', '/moodboard'],
        ['orcamento', 'Orçamento', '/orcamento'],
        ['tarefas', 'Tarefas', '/tarefas'],
        ['cronograma', 'Cronograma', '/cronograma'],
        ['convidados', 'Convidados', '/convidados'],
        ['checkin', 'Check-in', '/checkin'],
        ['equipe', 'Equipe', '/equipe'],
      ]
    : [
        ['moodboard', 'Moodboard', '/moodboard'],
        ['tarefas', 'Tarefas', '/tarefas'],
        ['cronograma', 'Cronograma', '/cronograma'],
        ['convidados', 'Convidados', '/convidados'],
        ['checkin', 'Check-in', '/checkin'],
      ];
  return (
    <nav aria-label={`Seções do evento ${evento.nome}`} className="flex flex-wrap gap-2">
      {abas.map(([chave, rotulo, caminho]) => {
        const link = (
          <Link
            key={chave}
            href={`/organizador/eventos/${evento.id}${caminho}`}
            aria-current={chave === atual ? 'page' : undefined}
            className={`inline-flex min-h-11 items-center rounded-full border px-4 text-sm font-bold ${foco} ${chave === atual ? 'border-combina-primary bg-combina-primary text-combina-on-primary' : 'border-combina-border-focus bg-white text-combina-dark'}`}
          >
            {rotulo}
          </Link>
        );
        // A aba ativa leva o nome compartilhado: ao trocar de aba o destaque desliza de uma para a outra (View Transition).
        return chave === atual ? (
          <ViewTransition key={chave} name="aba-evento-ativa" share="morph" default="none">{link}</ViewTransition>
        ) : (
          link
        );
      })}
    </nav>
  );
}

/** Dono e membros ativos como [usuarioId, nome], para escolher o responsável de uma tarefa. */
export async function pessoasDoEvento(eventoId: string): Promise<Array<[string, string]>> {
  const equipe = await buscar<EquipeEvento>(`/eventos/${eventoId}/equipe`);
  return [
    [equipe.dono.usuarioId, `${equipe.dono.nome} (organizador)`],
    ...equipe.membros.filter((m) => m.status === 'ATIVO').map((m): [string, string] => [m.usuarioId, m.nome]),
  ];
}

/** Só para membros: sair da equipe do evento. */
export function BotaoSairDaEquipe({ evento }: { evento: ContextoEvento }) {
  if (evento.souDono) return null;
  return (
    <AcaoConfirmada
      acao={sairDaEquipe.bind(null, evento.id)}
      rotulo="Sair da equipe"
      perigo
      confirmacao={`Sair da equipe do evento "${evento.nome}"? Você perde o acesso na hora; só volta se for convidado de novo.`}
    />
  );
}
