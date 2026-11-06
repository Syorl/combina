import { cookies } from 'next/headers';
import { API_URL, COOKIE_SESSAO } from '@/lib/config';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const tipo = url.searchParams.get('tipo') ?? 'pedidos';

  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!token) {
    return new Response('Não autenticado', { status: 401 });
  }

  const resposta = await fetch(`${API_URL}/admin/agora/exportar?tipo=${encodeURIComponent(tipo)}`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!resposta.ok) {
    return new Response('Erro ao exportar arquivo', { status: resposta.status });
  }

  const headers = new Headers();
  headers.set('Content-Type', resposta.headers.get('Content-Type') ?? 'text/csv; charset=utf-8');
  headers.set(
    'Content-Disposition',
    resposta.headers.get('Content-Disposition') ?? `attachment; filename="agora-${tipo}.csv"`,
  );

  return new Response(resposta.body, {
    status: 200,
    headers,
  });
}
