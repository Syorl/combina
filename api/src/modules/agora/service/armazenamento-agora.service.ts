import {
  BadRequestException,
  Injectable,
  Logger,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { createReadStream, promises as fs } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

export const TAMANHO_MAXIMO_FOTO_AGORA = 5 * 1024 * 1024; // 5 MB
const MAX_DIMENSAO = 1200;
const MAX_PIXELS = 25_000_000;

export function detectarTipoImagem(b: Buffer): 'jpeg' | 'png' | 'webp' | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (
    b.length >= 8 &&
    b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  )
    return 'png';
  if (
    b.length >= 12 &&
    b.subarray(0, 4).toString('latin1') === 'RIFF' &&
    b.subarray(8, 12).toString('latin1') === 'WEBP'
  )
    return 'webp';
  return null;
}

@Injectable()
export class ArmazenamentoAgoraService {
  private readonly logger = new Logger(ArmazenamentoAgoraService.name);
  private readonly diretorio = join(process.cwd(), 'uploads', 'agora');

  private async garantirDiretorio(): Promise<void> {
    await fs.mkdir(this.diretorio, { recursive: true });
  }

  async processarESalvarFoto(buffer: Buffer): Promise<{ arquivo: string; url: string }> {
    if (!buffer || buffer.length === 0) {
      throw new BadRequestException('Arquivo não enviado ou vazio.');
    }
    if (buffer.length > TAMANHO_MAXIMO_FOTO_AGORA) {
      throw new BadRequestException('A imagem não pode ultrapassar 5 MB.');
    }

    const tipo = detectarTipoImagem(buffer);
    if (!tipo) {
      throw new UnsupportedMediaTypeException('Envie uma imagem JPG, PNG ou WebP válida.');
    }

    let webpBuffer: Buffer;
    try {
      webpBuffer = await sharp(buffer, { limitInputPixels: MAX_PIXELS, failOn: 'error' })
        .rotate()
        .resize({ width: MAX_DIMENSAO, height: MAX_DIMENSAO, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer();
    } catch {
      throw new BadRequestException('Arquivo de imagem inválido ou corrompido.');
    }

    await this.garantirDiretorio();
    const nomeArquivo = `${randomUUID()}.webp`;
    const caminho = join(this.diretorio, nomeArquivo);
    await fs.writeFile(caminho, webpBuffer);

    return {
      arquivo: nomeArquivo,
      url: `/arquivos/agora/${nomeArquivo}`,
    };
  }

  async abrir(arquivo: string): Promise<{ fluxo: NodeJS.ReadableStream; tamanho: number } | null> {
    if (!/^[0-9a-f-]+\.webp$/i.test(arquivo)) return null;
    const caminho = join(this.diretorio, arquivo);
    try {
      const stats = await fs.stat(caminho);
      if (!stats.isFile()) return null;
      return {
        fluxo: createReadStream(caminho),
        tamanho: stats.size,
      };
    } catch {
      return null;
    }
  }
}
