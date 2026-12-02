import 'server-only';
import { cookies } from 'next/headers';
import { API_URL, COOKIE_SESSAO } from '@/lib/config';

const TIPOS = ['contratacoes', 'financeiro', 'usuarios', 'fornecedores'];
const PERIODOS = ['7d', '30d', '90d', '12m', 'todos'];

/**
 * Relatório CSV do admin. O navegador envia o formulário aqui (mesma origem, cookie httpOnly) e o servidor chama a
 * API com o token: o token não chega ao JavaScript da página. Tipo e período seguem uma lista fixa; a API ainda exige ADMIN.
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

  const dados = await req.formData();
  const tipo = String(dados.get('tipo') ?? '');
  const periodo = String(dados.get('periodo') ?? '30d');
  if (!TIPOS.includes(tipo) || !PERIODOS.includes(periodo)) return new Response('Relatório inválido.', { status: 400 });

  try {
    const r = await fetch(`${API_URL}/admin/relatorios/${tipo}.csv?periodo=${periodo}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
    if (!r.ok) return new Response('Não foi possível gerar o relatório.', { status: r.status >= 500 ? 502 : r.status });
    const disposicao = r.headers.get('content-disposition') ?? `attachment; filename="${tipo}.csv"`;
    return new Response(await r.text(), {
      status: 200,
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': disposicao, 'Cache-Control': 'private, no-store' },
    });
  } catch {
    return new Response('Serviço indisponível no momento.', { status: 502 });
  }
}
