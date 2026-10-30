'use server';

import { revalidatePath } from 'next/cache';
import type { EstadoForm } from '@/types/auth';
import { enviar, exigirUsuario, exigirUuid, texto } from '@/lib/servidor';

type Decisao = 'aprovar' | 'rejeitar' | 'suspender';

async function decidir(id: string, decisao: Decisao, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('ADMIN');
  exigirUuid(id);
  let corpo: { motivo: string } | undefined;
  if (decisao !== 'aprovar') {
    const motivo = texto(dados, 'motivo');
    if (motivo.length < 3) return { erro: 'Informe o motivo (mínimo de 3 caracteres).' };
    corpo = { motivo };
  }
  const r = await enviar(`/admin/fornecedores/${id}/${decisao}`, { metodo: 'POST', corpo });
  if (!r.ok) return r.estado;
  revalidatePath('/admin/fornecedores');
  return {};
}

export async function aprovarFornecedor(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  return decidir(id, 'aprovar', dados);
}

export async function rejeitarFornecedor(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  return decidir(id, 'rejeitar', dados);
}

export async function suspenderFornecedor(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  return decidir(id, 'suspender', dados);
}
