import 'server-only';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { API_URL, COOKIE_SESSAO } from '@/lib/config';

const MAX_BYTES = 5 * 1024 * 1024;
const json = (corpo: Record<string, unknown>, status: number) => Response.json(corpo, { status });

function mesmaOrigem(req: Request): boolean {
  const origem = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  try {
    return Boolean(origem && host && new URL(origem).host === host);
  } catch {
    return false;
  }
}

async function tipoValido(params: Promise<{ tipo: string }>): Promise<'logo' | 'capa' | null> {
  const { tipo } = await params;
  return tipo === 'logo' || tipo === 'capa' ? tipo : null;
}

/** Upload da logo/capa da loja pelo BFF (mesma origem + cookie httpOnly); o servidor repassa à API com o token. */
export async function POST(req: Request, { params }: { params: Promise<{ tipo: string }> }): Promise<Response> {
  const tipo = await tipoValido(params);
  if (!tipo) return json({ erro: 'Tipo inválido.' }, 404);
  if (!mesmaOrigem(req)) return json({ erro: 'Origem não permitida.' }, 403);
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!token) return json({ erro: 'Sua sessão expirou. Entre novamente.' }, 401);
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BYTES + 64 * 1024) return json({ erro: 'A imagem deve ter no máximo 5 MB.' }, 413);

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
  saida.set('arquivo', arquivo, 'imagem'); // o nome enviado não é repassado
  try {
    const r = await fetch(`${API_URL}/fornecedores/marca/${tipo}`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: saida, cache: 'no-store' });
    if (r.ok) {
      revalidatePath('/fornecedor/perfil');
      return json({ ok: true, ...((await r.json()) as Record<string, unknown>) }, 201);
    }
    const mensagens: Record<number, string> = {
      400: 'Não foi possível usar essa imagem. Envie um JPG, PNG ou WebP.',
      401: 'Sua sessão expirou. Entre novamente.',
      404: 'Salve o perfil da loja antes de enviar imagens.',
      413: 'A imagem deve ter no máximo 5 MB.',
      429: 'Muitos envios em pouco tempo. Aguarde um minuto.',
    };
    return json({ erro: mensagens[r.status] ?? 'Não foi possível enviar a imagem agora.' }, r.status >= 500 ? 502 : r.status);
  } catch {
    return json({ erro: 'Não foi possível falar com o servidor. Tente novamente.' }, 502);
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ tipo: string }> }): Promise<Response> {
  const tipo = await tipoValido(params);
  if (!tipo) return json({ erro: 'Tipo inválido.' }, 404);
  if (!mesmaOrigem(req)) return json({ erro: 'Origem não permitida.' }, 403);
  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!token) return json({ erro: 'Sua sessão expirou. Entre novamente.' }, 401);
  try {
    const r = await fetch(`${API_URL}/fornecedores/marca/${tipo}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
    if (r.ok) {
      revalidatePath('/fornecedor/perfil');
      return json({ ok: true }, 200);
    }
    return json({ erro: 'Não foi possível remover a imagem agora.' }, r.status >= 500 ? 502 : r.status);
  } catch {
    return json({ erro: 'Não foi possível falar com o servidor. Tente novamente.' }, 502);
  }
}
