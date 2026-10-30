import sharp from 'sharp';

export const TAMANHO_MAXIMO_BYTES = 5 * 1024 * 1024;
const MAX_LARGURA = 1920;
const MAX_ALTURA = 1080;
const LARGURA_MINIATURA = 400;
/** Recusa imagens gigantes (bomba de descompressão) mesmo que o arquivo seja pequeno. */
const MAX_PIXELS = 40_000_000;

export type TipoImagem = 'jpeg' | 'png' | 'webp';

/** Descobre o tipo pelo CONTEÚDO (bytes iniciais); extensão e Content-Type enviados pelo cliente não valem. */
export function detectarTipo(b: Buffer): TipoImagem | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.length >= 12 && b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
  return null;
}

export interface ImagemProcessada {
  principal: Buffer;
  miniatura: Buffer;
  largura: number;
  altura: number;
}

/**
 * Reprocessa a imagem: aplica a orientação do EXIF e descarta todos os metadados (EXIF/GPS, perfis),
 * limita a 1920×1080 e converte para WebP (q85), mais uma miniatura de 400 px. O arquivo original nunca é guardado.
 */
export async function processarImagem(entrada: Buffer): Promise<ImagemProcessada> {
  const base = () => sharp(entrada, { limitInputPixels: MAX_PIXELS, failOn: 'error' }).rotate();
  const principal = await base()
    .resize({ width: MAX_LARGURA, height: MAX_ALTURA, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 85 })
    .toBuffer({ resolveWithObject: true });
  const miniatura = await base()
    .resize({ width: LARGURA_MINIATURA, height: LARGURA_MINIATURA, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();
  return { principal: principal.data, miniatura, largura: principal.info.width, altura: principal.info.height };
}
