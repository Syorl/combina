import 'server-only';
import { cookies } from 'next/headers';
import { API_URL, COOKIE_SESSAO } from '@/lib/config';

const NOME_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;

/** Entrega as fotos dos itens do Combina Agora: o navegador só fala com o front, que busca na API pelo servidor. */
export async function GET(_req: Request, { params }: { params: Promise<{ arquivo: string }> }): Promise<Response> {
  const { arquivo } = await params;
  if (!NOME_VALIDO.test(arquivo)) return new Response(null, { status: 404 });

  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  let resposta: Response;
  try {
    resposta = await fetch(`${API_URL}/arquivos/agora/${arquivo}`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, cache: 'no-store' });
  } catch {
    return new Response(null, { status: 502 });
  }
  if (!resposta.ok || !resposta.body) return new Response(null, { status: 404 });

  return new Response(resposta.body, {
    status: 200,
    headers: {
      'Content-Type': 'image/webp',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': 'inline',
      'Cache-Control': resposta.headers.get('cache-control') ?? 'private, no-store',
      ...(resposta.headers.get('content-length') ? { 'Content-Length': resposta.headers.get('content-length') as string } : {}),
    },
  });
}
