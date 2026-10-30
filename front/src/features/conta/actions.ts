'use server';

import { redirect } from 'next/navigation';
import { encerrarSessao } from '@/lib/sessao';
import type { EstadoForm } from '@/types/auth';
import { enviar, exigirUsuario, texto } from '@/lib/servidor';

/** Exclusão definitiva (anonimiza os dados pessoais). Exige a senha; a API recusa se houver contrato ativo ou ocorrência aberta. */
export async function excluirConta(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario();
  const senha = dados.get('senha') ? String(dados.get('senha')) : '';
  if (texto(dados, 'confirmacao').toUpperCase() !== 'EXCLUIR') return { erro: 'Digite EXCLUIR para confirmar.' };
  if (senha.length < 6) return { erro: 'Digite a sua senha para confirmar.' };
  const r = await enviar('/conta/excluir', { metodo: 'POST', corpo: { senha } });
  if (!r.ok) return r.estado;
  await encerrarSessao();
  redirect('/auth/login?aviso=conta-excluida');
}
