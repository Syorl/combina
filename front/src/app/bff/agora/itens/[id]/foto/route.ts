import 'server-only';
import { cookies } from 'next/headers';
import { API_URL, COOKIE_SESSAO } from '@/lib/config';
import { ehUuid } from '@/lib/formatar';

const MAX_BYTES = 5 * 1024 * 1024;
const json = (corpo: Record<string, unknown>, status: number) => Response.json(corpo, { status });

/**
 * Foto de um item do Combina Agora pelo BFF: o navegador envia para cá (mesma origem, cookie httpOnly) e o servidor
 * repassa para a API com o token, que valida o tipo real, o tamanho e re-codifica a imagem.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const origem = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  let mesmaOrigem = false;
  try {
    mesmaOrigem = Boolean(origem && host && new URL(origem).host === host);
  } catch {
    mesmaOrigem = false;
  }
  if (!mesmaOrigem) return json({ erro: 'Origem não permitida.' }, 403);

  const { id } = await params;
  if (!ehUuid(id)) return json({ erro: 'Item inválido.' }, 400);

  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!token) return json({ erro: 'Sua sessão expirou. Entre novamente.' }, 401);

  const declarado = Number(req.headers.get('content-length') ?? 0);
  if (declarado > MAX_BYTES + 64 * 1024) return json({ erro: 'A imagem deve ter no máximo 5 MB.' }, 413);

  let entrada: FormData;
  try {
    entrada = await req.formData();
  } catch {
    return json({ erro: 'Envio inválido.' }, 400);
  }
  const arquivo = entrada.get('arquivo');
  if (!(arquivo instanceof File) || arquivo.size === 0) return json({ erro: 'Escolha uma imagem.' }, 400);
  if (arquivo.size > MAX_BYTES) return json({ erro: 'A imagem deve ter no máximo 5 MB.' }, 413);

  const saida = new FormData();
  saida.set('arquivo', arquivo, 'foto');

  try {
    const resposta = await fetch(`${API_URL}/agora/fornecedor/itens/${id}/foto`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: saida, cache: 'no-store' });
    if (resposta.ok) return json({ ok: true }, 201);
    const mensagens: Record<number, string> = {
      400: 'Não foi possível enviar essa imagem.',
      401: 'Sua sessão expirou. Entre novamente.',
      403: 'Você não tem permissão para enviar fotos.',
      404: 'Item não encontrado.',
      413: 'A imagem deve ter no máximo 5 MB.',
      415: 'Formato não aceito. Envie uma imagem JPG, PNG ou WebP.',
      429: 'Muitos envios em pouco tempo. Aguarde um minuto.',
    };
    return json({ erro: mensagens[resposta.status] ?? 'Não foi possível enviar a imagem agora.' }, resposta.status >= 500 ? 502 : resposta.status);
  } catch {
    return json({ erro: 'Não foi possível falar com o servidor. Tente novamente.' }, 502);
  }
}
