'use server';

import { revalidatePath } from 'next/cache';
import type { EstadoForm } from '@/types/auth';
import { ehUuid } from '@/lib/formatar';
import { enviar, exigirUsuario, exigirUuid, texto } from '@/lib/servidor';

const CAMINHO = '/fornecedor/portfolio';

export async function atualizarFoto(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  exigirUuid(id);
  const descricaoAlt = texto(dados, 'descricaoAlt');
  if (descricaoAlt.length > 200) return { erro: 'A descrição deve ter até 200 caracteres.' };
  const r = await enviar(`/fornecedores/portfolio/${id}`, {
    metodo: 'PATCH',
    corpo: { descricaoAlt, tipoEvento: texto(dados, 'tipoEvento') },
  });
  if (!r.ok) return r.estado;
  revalidatePath(CAMINHO);
  return { mensagem: descricaoAlt ? 'Descrição salva. A foto aparece na sua loja.' : 'Descrição removida. A foto saiu da loja pública.' };
}

export async function removerFoto(id: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  exigirUuid(id);
  const r = await enviar(`/fornecedores/portfolio/${id}`, { metodo: 'DELETE' });
  if (!r.ok) return r.estado;
  revalidatePath(CAMINHO);
  return {};
}

/** `ids` é a nova ordem completa (a página monta a troca de duas posições). */
export async function moverFoto(ids: string[], _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario('FORNECEDOR');
  if (!ids.every(ehUuid)) return { erro: 'Fotos inválidas.' };
  const r = await enviar('/fornecedores/portfolio/ordem', { metodo: 'PUT', corpo: { ids } });
  if (!r.ok) return r.estado;
  revalidatePath(CAMINHO);
  return {};
}
