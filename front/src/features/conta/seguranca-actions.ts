'use server';

import { revalidatePath } from 'next/cache';
import { chamarApi } from '@/lib/api';
import { iniciarSessao } from '@/lib/sessao';
import type { EstadoForm } from '@/types/auth';
import { enviar, exigirUsuario, exigirUuid, texto } from '@/lib/servidor';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Pede a troca de e-mail: a API manda o link ao endereço NOVO e o atual segue valendo até a confirmação. */
export async function trocarEmail(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario();
  const senha = dados.get('senha') ? String(dados.get('senha')) : '';
  const campos = { novoEmail: texto(dados, 'novoEmail') };
  if (!EMAIL.test(campos.novoEmail)) return { erro: 'Confira o e-mail: ele precisa ter o formato nome@dominio.com.', campos };
  if (!senha) return { erro: 'Digite a sua senha para confirmar a troca.', campos };
  const r = await enviar('/auth/trocar-email', { metodo: 'POST', corpo: { novoEmail: campos.novoEmail, senha } });
  if (!r.ok) return { ...r.estado, campos };
  return { mensagem: 'Enviamos um link de confirmação ao novo e-mail. Ele vale por 1 hora.' };
}

/** Confirma o link recebido; a API devolve uma sessão nova (as outras caem), que passa a valer neste navegador. */
export async function confirmarEmail(token: string): Promise<{ ok: boolean; erro?: string; email?: string }> {
  await exigirUsuario();
  if (!token || token.length < 20) return { ok: false, erro: 'Link de confirmação inválido.' };
  const r = await chamarApi<{ accessToken: string; usuario: { email: string } }>('/auth/confirmar-email', { metodo: 'POST', corpo: { token } });
  if (!r.ok || !r.dados) return { ok: false, erro: r.status === 409 ? 'Este e-mail já está em uso por outra conta.' : 'Link inválido ou expirado. Peça a troca de novo na página de Segurança.' };
  await iniciarSessao(r.dados.accessToken);
  return { ok: true, email: r.dados.usuario.email };
}

export async function encerrarSessaoConta(id: string, _: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario();
  exigirUuid(id);
  const r = await enviar(`/conta/sessoes/${id}`, { metodo: 'DELETE' });
  if (!r.ok) return r.estado;
  revalidatePath('/conta/seguranca');
  return {};
}

export async function encerrarOutrasSessoes(_: EstadoForm, __: FormData): Promise<EstadoForm> {
  await exigirUsuario();
  const r = await enviar('/conta/sessoes/encerrar-outras', { metodo: 'POST' });
  if (!r.ok) return r.estado;
  revalidatePath('/conta/seguranca');
  const n = (r.dados as { encerradas?: number } | null)?.encerradas ?? 0;
  return { mensagem: n > 0 ? `${n} ${n === 1 ? 'sessão encerrada' : 'sessões encerradas'}.` : 'Não havia outras sessões abertas.' };
}
