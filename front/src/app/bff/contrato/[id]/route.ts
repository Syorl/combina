import 'server-only';
import { cookies } from 'next/headers';
import { API_URL, COOKIE_SESSAO } from '@/lib/config';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * PDF do contrato para baixar. O navegador pede aqui (mesma origem, cookie httpOnly) e o servidor chama a API com
 * o token: o token nunca chega ao JavaScript da página. A API confere se quem pede é parte da contratação.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await params;
  if (!UUID.test(id)) return new Response('Contrato não encontrado.', { status: 404 });
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!token) return new Response('Sua sessão expirou. Entre novamente.', { status: 401 });
  try {
    const r = await fetch(`${API_URL}/contratacoes/${id}/contrato.pdf`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
    if (!r.ok) return new Response('Não foi possível gerar o PDF agora.', { status: r.status >= 500 ? 502 : r.status });
    return new Response(r.body, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="contrato-combina-${id.slice(0, 8)}.pdf"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return new Response('Serviço indisponível no momento.', { status: 502 });
  }
}
