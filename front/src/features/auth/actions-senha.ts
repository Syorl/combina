'use server';

import type { EstadoForm } from '@/types/auth';
import { chamarApi } from '@/lib/api';
import { iniciarSessao } from '@/lib/sessao';
import { exigirUsuario } from '@/lib/servidor';

/**
 * Troca a senha com a sessão atual. A API derruba os outros tokens e devolve uma sessão nova;
 * regravamos o cookie com ela para quem trocou continuar logado (o JWT segue só no cookie httpOnly).
 */
export async function alterarSenha(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  await exigirUsuario();
  const senhaAtual = String(dados.get('senhaAtual') ?? '');
  const novaSenha = String(dados.get('novaSenha') ?? '');
  if (novaSenha !== String(dados.get('confirmacao') ?? '')) return { erro: 'A confirmação não confere com a nova senha.' };

  const r = await chamarApi<{ accessToken: string }>('/auth/alterar-senha', { metodo: 'POST', corpo: { senhaAtual, novaSenha } });
  if (!r.ok || !r.dados) {
    return { erro: r.status === 400 ? 'A senha atual está incorreta.' : r.status === 401 ? 'Sua sessão expirou. Entre novamente.' : r.erro };
  }
  await iniciarSessao(r.dados.accessToken);
  return { mensagem: 'Senha alterada. As outras sessões foram encerradas.' };
}
