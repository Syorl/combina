import 'server-only';
import { isIP } from 'node:net';
import { cookies, headers } from 'next/headers';
import { API_URL, COOKIE_SESSAO } from './config';

export interface RespostaApi<T> {
  ok: boolean;
  status: number;
  dados: T | null;
  /** Mensagem já tratada, segura para exibir ao usuário. */
  erro?: string;
}

export interface OpcoesApi {
  metodo?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  corpo?: unknown;
  /** Token explícito (login); por padrão usa o cookie de sessão, quando existir. */
  token?: string;
  /** Parâmetros de query; valores vazios são ignorados. */
  query?: Record<string, string | number | undefined>;
  /** Cabeçalhos adicionais (ex.: X-Participante). */
  headers?: Record<string, string>;
}

function mensagemAmigavel(status: number, corpo: unknown): string {
  if (status === 429) return 'Muitas tentativas. Aguarde um minuto e tente novamente.';
  if (status >= 500) return 'Serviço indisponível no momento. Tente novamente em instantes.';
  if (status === 403) return 'Você não tem permissão para esta ação.';
  if (status === 404) return 'Registro não encontrado.';
  const msg = (corpo as { message?: unknown } | null)?.message;
  if (Array.isArray(msg)) return msg.filter((m) => typeof m === 'string').join(' ');
  if (typeof msg === 'string') return msg;
  return 'Não foi possível concluir a operação.';
}

/**
 * IP do usuário final para o rate limit da API. Usa a última entrada de `X-Forwarded-For`
 * (a que o proxy mais próximo acrescentou); em produção o front deve ficar atrás de um proxy reverso,
 * senão o cabeçalho é controlado pelo próprio cliente.
 */
async function ipDoCliente(): Promise<string | undefined> {
  const encaminhado = (await headers()).get('x-forwarded-for');
  const ip = encaminhado?.split(',').at(-1)?.trim();
  return ip && isIP(ip) ? ip : undefined;
}

function montarCaminho(caminho: string, query?: OpcoesApi['query']): string {
  const params = new URLSearchParams();
  for (const [chave, valor] of Object.entries(query ?? {})) {
    if (valor !== undefined && valor !== '') params.set(chave, String(valor));
  }
  const texto = params.toString();
  return texto ? `${caminho}?${texto}` : caminho;
}

/** Chama a API pelo servidor; o token nunca sai daqui. */
export async function chamarApi<T>(caminho: string, opcoes: OpcoesApi = {}): Promise<RespostaApi<T>> {
  try {
    const ip = await ipDoCliente();
    const token = opcoes.token ?? (await cookies()).get(COOKIE_SESSAO)?.value;
    const resposta = await fetch(`${API_URL}${montarCaminho(caminho, opcoes.query)}`, {
      method: opcoes.metodo ?? 'GET',
      headers: {
        ...(opcoes.corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(ip ? { 'X-Forwarded-For': ip } : {}),
        ...opcoes.headers,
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
