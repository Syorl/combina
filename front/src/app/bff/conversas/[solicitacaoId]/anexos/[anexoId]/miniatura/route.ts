import 'server-only';
import { cookies } from 'next/headers';
import { API_URL, COOKIE_SESSAO } from '@/lib/config';
import { ehUuid } from '@/lib/formatar';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ solicitacaoId: string; anexoId: string }> },
): Promise<Response> {
  const { solicitacaoId, anexoId } = await params;
  if (!ehUuid(solicitacaoId) || !ehUuid(anexoId)) {
    return new Response('Miniatura não encontrada.', { status: 404 });
  }

  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!token) {
    return new Response('Sua sessão expirou. Entre novamente.', { status: 401 });
  }

  try {
    let resposta = await fetch(`${API_URL}/solicitacoes/${solicitacaoId}/anexos/${anexoId}/miniatura`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });

    // Se o endpoint de miniatura retornar 404, faz fallback para o arquivo principal
    if (resposta.status === 404) {
      resposta = await fetch(`${API_URL}/solicitacoes/${solicitacaoId}/anexos/${anexoId}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
    }

    if (!resposta.ok || !resposta.body) {
      return new Response('Miniatura não encontrada.', {
        status: resposta.status >= 500 ? 502 : resposta.status,
      });
    }

    const contentType = resposta.headers.get('content-type') ?? 'image/webp';

    return new Response(resposta.body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': 'inline',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': resposta.headers.get('cache-control') ?? 'private, no-store',
        ...(resposta.headers.get('content-length')
          ? { 'Content-Length': resposta.headers.get('content-length') as string }
          : {}),
      },
    });
  } catch {
    return new Response('Serviço indisponível no momento.', { status: 502 });
  }
}
