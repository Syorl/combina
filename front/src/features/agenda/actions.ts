'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { EstadoForm } from '@/types/auth';
import { deInputDataHora } from '@/lib/formatar';
import { enviar, exigirUsuario, exigirUuid, texto, textoOuUndefined } from '@/lib/servidor';

const base = (eventoId: string) => `/organizador/eventos/${eventoId}/cronograma`;

function lerItem(dados: FormData) {
  const campos = {
    inicio: texto(dados, 'inicio'),
    fim: texto(dados, 'fim'),
    atividade: texto(dados, 'atividade'),
    local: texto(dados, 'local'),
    observacao: texto(dados, 'observacao'),
  };
  if (!campos.inicio) return { campos, erro: 'Informe o horário de início.' };
  if (campos.fim && campos.fim < campos.inicio) return { campos, erro: 'O fim não pode ser antes do início.' };
  return {
    campos,
    corpo: {
      inicio: deInputDataHora(campos.inicio),
      fim: campos.fim ? deInputDataHora(campos.fim) : undefined,
      atividade: campos.atividade,
      local: textoOuUndefined(dados, 'local'),
      observacao: textoOuUndefined(dados, 'observacao'),
    },
  };
}

export async function criarItem(eventoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  const { campos, erro, corpo } = lerItem(dados);
  if (erro) return { erro, campos };
  const r = await enviar(`/eventos/${eventoId}/cronograma`, { metodo: 'POST', corpo });
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath(base(eventoId));
  return { mensagem: 'Item adicionado ao cronograma.' };
}

export async function atualizarItem(eventoId: string, itemId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  exigirUuid(itemId);
  const { campos, erro, corpo } = lerItem(dados);
  if (erro) return { erro, campos };
  const r = await enviar(`/eventos/${eventoId}/cronograma/${itemId}`, { metodo: 'PATCH', corpo });
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath(base(eventoId));
  redirect(base(eventoId));
}

export async function excluirItem(eventoId: string, itemId: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(eventoId);
  exigirUuid(itemId);
  const r = await enviar(`/eventos/${eventoId}/cronograma/${itemId}`, { metodo: 'DELETE' });
  if (!r.ok) return r.estado;
  revalidatePath(base(eventoId));
  return {};
}
