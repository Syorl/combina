'use server';

import { revalidatePath } from 'next/cache';
import { enviar, exigirUsuario, exigirUuid } from '@/lib/servidor';

export async function atualizarStatusFornecedorDiaD(
  eventoId: string,
  contratacaoId: string,
  etapa: string,
): Promise<{ ok: boolean; erro?: string; etapaAtual?: string }> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  exigirUuid(contratacaoId);

  const r = await enviar(
    `/contratacoes/${contratacaoId}/dia-d/status`,
    { metodo: 'POST', corpo: { etapa } },
    'Não foi possível atualizar o status no Modo Dia D.',
  );

  if (!r.ok) return { ok: false, erro: r.estado.erro || 'Falha ao atualizar status.' };
  revalidatePath(`/organizador/eventos/${eventoId}/dia-d`);
  return { ok: true, etapaAtual: (r.dados as { etapaAtual?: string })?.etapaAtual };
}

export async function alternarStatusTarefaDiaD(
  eventoId: string,
  tarefaId: string,
  concluida: boolean,
): Promise<{ ok: boolean; erro?: string }> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  exigirUuid(tarefaId);

  const status = concluida ? 'CONCLUIDA' : 'PENDENTE';
  const r = await enviar(`/eventos/${eventoId}/tarefas/${tarefaId}`, {
    metodo: 'PATCH',
    corpo: { status },
  });

  if (!r.ok) return { ok: false, erro: r.estado.erro || 'Falha ao atualizar tarefa.' };
  revalidatePath(`/organizador/eventos/${eventoId}/dia-d`);
  return { ok: true };
}
