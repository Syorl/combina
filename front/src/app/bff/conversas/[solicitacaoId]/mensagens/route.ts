import 'server-only';
import { cookies } from 'next/headers';
import { API_URL, COOKIE_SESSAO } from '@/lib/config';
import { ehUuid } from '@/lib/formatar';
import type { MensagemChat } from '@/types/dominio';

const MAX_ANEXOS = 4;
const MAX_BYTES_IMAGEM = 8 * 1024 * 1024;
const MAX_BYTES_PDF = 10 * 1024 * 1024;

const TIPOS_VALIDOS = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/jpg', 'application/pdf']);
const EXT_VALIDAS = /\.(jpe?g|png|webp|pdf)$/i;

const json = (corpo: Record<string, unknown>, status: number) => Response.json(corpo, { status });

/**
 * Envio de mensagem com anexos via BFF: o navegador faz o upload para cá (mesma origem, cookie httpOnly)
 * e o servidor repassa para a API com o Bearer token.
 */
export async function POST(
  req: Request,
  { params }: { params: Promise<{ solicitacaoId: string }> },
): Promise<Response> {
  const { solicitacaoId } = await params;
  if (!ehUuid(solicitacaoId)) {
    return json({ erro: 'Conversa inválida.' }, 400);
  }

  // Defesa CSRF: origem deve corresponder ao host
  const origem = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  let mesmaOrigem = false;
  try {
    mesmaOrigem = Boolean(origem && host && new URL(origem).host === host);
  } catch {
    mesmaOrigem = false;
  }
  if (!mesmaOrigem) {
    return json({ erro: 'Origem não permitida.' }, 403);
  }

  const token = (await cookies()).get(COOKIE_SESSAO)?.value;
  if (!token) {
    return json({ erro: 'Sua sessão expirou. Entre novamente.' }, 401);
  }

  let entrada: FormData;
  try {
    entrada = await req.formData();
  } catch {
    return json({ erro: 'Envio inválido.' }, 400);
  }

  const textoBruto = entrada.get('texto');
  const texto = typeof textoBruto === 'string' ? textoBruto.trim() : '';

  // Pode vir como múltiplos campos 'anexos' ou 'anexo'
  const todosValores = [...entrada.getAll('anexos'), ...entrada.getAll('anexo')];
  const arquivos = todosValores.filter((v): v is File => v instanceof File && v.size > 0);

  if (!texto && arquivos.length === 0) {
    return json({ erro: 'Escreva uma mensagem ou selecione arquivos para enviar.' }, 400);
  }

  if (arquivos.length > MAX_ANEXOS) {
    return json({ erro: `Limite de no máximo ${MAX_ANEXOS} arquivos por mensagem.` }, 400);
  }

  for (const arq of arquivos) {
    const mime = arq.type.toLowerCase();
    const nome = arq.name.toLowerCase();
    const ehImagem = mime.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(nome);
    const ehPdf = mime === 'application/pdf' || /\.pdf$/i.test(nome);

    if (!TIPOS_VALIDOS.has(mime) && !EXT_VALIDAS.test(nome)) {
      return json({ erro: `Arquivo “${arq.name}” tem formato não suportado. Envie fotos ou PDF.` }, 400);
    }

    if (ehImagem && arq.size > MAX_BYTES_IMAGEM) {
      return json({ erro: `A imagem “${arq.name}” excede o limite de 8 MB.` }, 413);
    }
    if (ehPdf && arq.size > MAX_BYTES_PDF) {
      return json({ erro: `O PDF “${arq.name}” excede o limite de 10 MB.` }, 413);
    }
  }

  const saida = new FormData();
  if (texto) saida.append('texto', texto);
  for (const arq of arquivos) {
    saida.append('anexos', arq, arq.name);
  }

  try {
    const resposta = await fetch(`${API_URL}/solicitacoes/${solicitacaoId}/mensagens`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: saida,
      cache: 'no-store',
    });

    if (resposta.ok) {
      const mensagem: MensagemChat = await resposta.json();
      return json({ ok: true, mensagem }, 201);
    }

    const mensagensErro: Record<number, string> = {
      400: 'Dados inválidos. Verifique os arquivos e tente novamente.',
      401: 'Sua sessão expirou. Entre novamente.',
      403: 'Você não tem permissão para enviar mensagens nesta conversa.',
      404: 'Conversa não encontrada.',
      413: 'Os arquivos enviados excedem o limite de tamanho permitido.',
      415: 'Formato de arquivo não aceito.',
      429: 'Muitos envios em pouco tempo. Aguarde um minuto.',
    };

    let detalhe = '';
    try {
      const corpoErro = await resposta.json();
      detalhe = corpoErro?.message || corpoErro?.erro || '';
    } catch {
      // Ignora erro de parse
    }

    return json(
      { erro: detalhe || mensagensErro[resposta.status] || 'Não foi possível enviar a mensagem agora.' },
      resposta.status >= 500 ? 502 : resposta.status,
    );
  } catch {
    return json({ erro: 'Não foi possível falar com o servidor. Tente novamente.' }, 502);
  }
}
