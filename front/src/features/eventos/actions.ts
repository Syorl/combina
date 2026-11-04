'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { EstadoForm } from '@/types/auth';
import { deInputDataHora } from '@/lib/formatar';
import { enviar, exigirUsuario, exigirUuid, texto, textoOuUndefined } from '@/lib/servidor';

function lerEvento(dados: FormData) {
  const convidados = texto(dados, 'convidadosEstimados');
  return {
    campos: {
      nome: texto(dados, 'nome'),
      descricao: texto(dados, 'descricao'),
      data: texto(dados, 'data'),
      municipioId: texto(dados, 'municipioId'),
      cidadeRotulo: texto(dados, 'municipioIdRotulo'),
      bairro: texto(dados, 'bairro'),
      endereco: texto(dados, 'endereco'),
      convidadosEstimados: convidados,
    },
    corpo: {
      nome: texto(dados, 'nome'),
      descricao: textoOuUndefined(dados, 'descricao'),
      data: texto(dados, 'data') ? deInputDataHora(texto(dados, 'data')) : undefined,
      municipioId: Number(texto(dados, 'municipioId')) || undefined,
      bairro: textoOuUndefined(dados, 'bairro'),
      endereco: textoOuUndefined(dados, 'endereco'),
      convidadosEstimados: convidados ? Number(convidados) : undefined,
    },
  };
}

export async function criarEvento(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  const { campos, corpo } = lerEvento(dados);
  if (!corpo.municipioId) return { erro: 'Escolha a cidade do evento na lista.', campos };
  const r = await enviar('/eventos', { metodo: 'POST', corpo });
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath('/organizador/eventos');
  redirect(`/organizador/eventos/${(r.dados as { id: string }).id}`);
}

export async function atualizarEvento(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(id);
  const { campos, corpo } = lerEvento(dados);
  const r = await enviar(`/eventos/${id}`, { metodo: 'PATCH', corpo });
  if (!r.ok) return { ...r.estado, campos };
  revalidatePath('/organizador/eventos');
  redirect(`/organizador/eventos/${id}`);
}

export async function cancelarEvento(id: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('ORGANIZADOR');
  exigirUuid(id);
  const r = await enviar(
    `/eventos/${id}/cancelar`,
    { metodo: 'POST' },
    'Este evento tem contratação ativa. Cancele a contratação (seção "Contratações" desta página) antes de cancelar o evento.',
  );
  if (!r.ok) return r.estado;
  revalidatePath('/organizador/eventos');
  redirect(`/organizador/eventos/${id}`);
}
