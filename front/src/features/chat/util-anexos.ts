import type { AnexoMensagemChat } from '@/types/dominio';

export const MAX_ANEXOS = 4;
export const MAX_BYTES_IMAGEM = 8 * 1024 * 1024; // 8 MB
export const MAX_BYTES_PDF = 10 * 1024 * 1024; // 10 MB

const TIPOS_IMAGEM = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/jpg']);
const EXT_IMAGEM = /\.(jpe?g|png|webp)$/i;
const EXT_PDF = /\.pdf$/i;

export function formatarTamanho(bytes: number): string {
  if (bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  const mb = bytes / (1024 * 1024);
  return `${mb >= 10 ? Math.round(mb) : mb.toFixed(1)} MB`;
}

export type ValidacaoArquivo =
  | { ok: true; tipo: 'IMAGEM' | 'PDF' }
  | { ok: false; erro: string };

export function validarArquivo(arquivo: File): ValidacaoArquivo {
  const mime = arquivo.type.toLowerCase();
  const nome = arquivo.name.toLowerCase();

  const ehImagem = TIPOS_IMAGEM.has(mime) || EXT_IMAGEM.test(nome);
  const ehPdf = mime === 'application/pdf' || EXT_PDF.test(nome);

  if (!ehImagem && !ehPdf) {
    return {
      ok: false,
      erro: `“${arquivo.name}” não é aceito. Envie fotos (JPEG, PNG, WebP) ou PDF.`,
    };
  }

  if (ehImagem && arquivo.size > MAX_BYTES_IMAGEM) {
    return {
      ok: false,
      erro: `A foto “${arquivo.name}” tem ${formatarTamanho(arquivo.size)} e excede o limite de 8 MB.`,
    };
  }

  if (ehPdf && arquivo.size > MAX_BYTES_PDF) {
    return {
      ok: false,
      erro: `O PDF “${arquivo.name}” tem ${formatarTamanho(arquivo.size)} e excede o limite de 10 MB.`,
    };
  }

  return { ok: true, tipo: ehImagem ? 'IMAGEM' : 'PDF' };
}

export function urlAnexo(solicitacaoId: string, anexoId: string, miniatura = false): string {
  return `/bff/conversas/${solicitacaoId}/anexos/${anexoId}${miniatura ? '/miniatura' : ''}`;
}

export function textoPreviaAnexo(anexos?: AnexoMensagemChat[]): string {
  if (!anexos || anexos.length === 0) return '';
  const temFoto = anexos.some((a) => a.tipo === 'IMAGEM');
  return temFoto ? '📷 Foto' : '📄 Arquivo';
}
