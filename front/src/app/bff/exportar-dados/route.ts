import 'server-only';
import { cookies } from 'next/headers';
import { API_URL, COOKIE_SESSAO } from '@/lib/config';

/**
 * Exportação dos dados pessoais (LGPD) como arquivo JSON para baixar. O navegador pede aqui (mesma origem, cookie
 * httpOnly) e o servidor chama a API com o token: o token nunca chega ao JavaScript da página.
 */
export async function POST(req: Request): Promise<Response> {
  const origem = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  let mesmaOrigem = false;
  try {
    mesmaOrigem = Boolean(origem && host && new URL(origem).host === host);
  } catch {
    mesmaOrigem = false;
  }
  if (!mesmaOrigem) return new Response('Origem não permitida.', { status: 403 });

  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!token) return new Response('Sua sessão expirou. Entre novamente.', { status: 401 });

  try {
    const r = await fetch(`${API_URL}/conta/exportar-dados`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
    if (!r.ok) return new Response('Não foi possível exportar agora.', { status: r.status >= 500 ? 502 : r.status });
    const corpo = await r.text();
    const dia = new Date().toISOString().slice(0, 10);
    return new Response(corpo, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="meus-dados-combina-${dia}.json"`,
        'Cache-Control': 'private, no-store',
      },
    });
  } catch {
    return new Response('Serviço indisponível no momento.', { status: 502 });
  }
}
