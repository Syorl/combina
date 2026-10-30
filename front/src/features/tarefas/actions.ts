'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { EstadoForm } from '@/types/auth';
import { ehUuid, fimDoDia } from '@/lib/formatar';
import { enviar, exigirUsuario, exigirUuid, texto, textoOuUndefined } from '@/lib/servidor';

const base = (eventoId: string) => `/organizador/eventos/${eventoId}/tarefas`;
const STATUS = ['PENDENTE', 'EM_ANDAMENTO', 'CONCLUIDA'];

function lerTarefa(dados: FormData, edicao: boolean) {
  const campos = {
    titulo: texto(dados, 'titulo'),
    descricao: texto(dados, 'descricao'),
    prazo: texto(dados, 'prazo'),
    responsavelId: texto(dados, 'responsavelId'),
    status: texto(dados, 'status'),
  };
  if (campos.responsavelId && !ehUuid(campos.responsavelId)) return { campos, erro: 'Responsável inválido.' };
  if (campos.status && !STATUS.includes(campos.status)) return { campos, erro: 'Situação inválida.' };
  return {
    campos,
    corpo: {
      titulo: campos.titulo,
      descricao: textoOuUndefined(dados, 'descricao'),
      prazo: campos.prazo ? fimDoDia(campos.prazo) : undefined,
      // Na edição, vazio limpa o responsável; na criação, vazio = sem responsável.
      responsavelId: campos.responsavelId || (edicao ? null : undefined),
      status: campos.status || undefined,
    },
  };
}

export async function criarTarefa(eventoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  const { campos, erro, corpo } = lerTarefa(dados, false);
  if (erro) return { erro, campos };
  const r = await enviar(`/eventos/${eventoId}/tarefas`, { metodo: 'POST', corpo });
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath(base(eventoId));
  return { mensagem: 'Tarefa criada.' };
}

export async function atualizarTarefa(eventoId: string, tarefaId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  exigirUuid(tarefaId);
  const { campos, erro, corpo } = lerTarefa(dados, true);
  if (erro) return { erro, campos };
  const r = await enviar(`/eventos/${eventoId}/tarefas/${tarefaId}`, { metodo: 'PATCH', corpo });
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath(base(eventoId));
  redirect(base(eventoId));
}

export async function mudarStatusTarefa(eventoId: string, tarefaId: string, status: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  exigirUuid(tarefaId);
  if (!STATUS.includes(status)) return { erro: 'Situação inválida.' };
  const r = await enviar(`/eventos/${eventoId}/tarefas/${tarefaId}`, { metodo: 'PATCH', corpo: { status } });
  if (!r.ok) return r.estado;
  revalidatePath(base(eventoId));
  return {};
}

export async function excluirTarefa(eventoId: string, tarefaId: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  exigirUuid(tarefaId);
  const r = await enviar(`/eventos/${eventoId}/tarefas/${tarefaId}`, { metodo: 'DELETE' });
  if (!r.ok) return r.estado;
  revalidatePath(base(eventoId));
  return {};
}
