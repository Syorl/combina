import 'server-only';
import { API_URL } from './config';

export interface RespostaApi<T> {
  ok: boolean;
  status: number;
  dados: T | null;
  /** Mensagem já tratada, segura para exibir ao usuário. */
  erro?: string;
}

function mensagemAmigavel(status: number, corpo: unknown): string {
  if (status === 429) return 'Muitas tentativas. Aguarde um minuto e tente novamente.';
  if (status >= 500) return 'Serviço indisponível no momento. Tente novamente em instantes.';
  const msg = (corpo as { message?: unknown } | null)?.message;
  if (Array.isArray(msg)) return msg.filter((m) => typeof m === 'string').join(' ');
  if (typeof msg === 'string') return msg;
  return 'Não foi possível concluir a operação.';
}

/** Chama a API pelo servidor; o token nunca sai daqui. */
export async function chamarApi<T>(
  caminho: string,
  opcoes: { metodo?: 'GET' | 'POST'; corpo?: unknown; token?: string } = {},
): Promise<RespostaApi<T>> {
  try {
    const resposta = await fetch(`${API_URL}${caminho}`, {
      method: opcoes.metodo ?? 'GET',
      headers: {
        ...(opcoes.corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(opcoes.token ? { Authorization: `Bearer ${opcoes.token}` } : {}),
      },
      body: opcoes.corpo !== undefined ? JSON.stringify(opcoes.corpo) : undefined,
      cache: 'no-store',
    });
    const texto = await resposta.text();
    let corpo: unknown = null;
    try {
      corpo = texto ? JSON.parse(texto) : null;
    } catch {
      corpo = null;
    }
    if (!resposta.ok) {
      return { ok: false, status: resposta.status, dados: null, erro: mensagemAmigavel(resposta.status, corpo) };
    }
    return { ok: true, status: resposta.status, dados: corpo as T };
  } catch {
    return { ok: false, status: 0, dados: null, erro: 'Não foi possível falar com o servidor. Tente novamente.' };
  }
}
