import 'server-only';
import { API_URL } from '@/lib/config';

const NOME_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;

/** Entrega as fotos de perfil ao navegador (o navegador nunca fala com a API). Tipo fixo, sem reinterpretação. */
export async function GET(_req: Request, { params }: { params: Promise<{ arquivo: string }> }): Promise<Response> {
  const { arquivo } = await params;
  if (!NOME_VALIDO.test(arquivo)) return new Response(null, { status: 404 });
  let resposta: Response;
  try {
    resposta = await fetch(`${API_URL}/arquivos/perfil/${arquivo}`, { cache: 'no-store' });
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
      'Cache-Control': 'public, max-age=31536000, immutable',
      ...(resposta.headers.get('content-length') ? { 'Content-Length': resposta.headers.get('content-length') as string } : {}),
    },
  });
}
