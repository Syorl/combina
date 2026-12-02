import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  Optional,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import {
  ARMAZENAMENTO_ADAPTADOR,
  AdaptadorArmazenamentoLocal,
  type AdaptadorArmazenamento,
  type ArquivoAberto,
} from '../../../shared/armazenamento';

export const TAMANHO_MAXIMO_FOTO_AGORA = 5 * 1024 * 1024; // 5 MB
const MAX_DIMENSAO = 1200;
const MAX_PIXELS = 25_000_000;
const NOME_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/i;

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
  private readonly adaptador: AdaptadorArmazenamento;

  constructor(
    @Optional()
    @Inject(ARMAZENAMENTO_ADAPTADOR)
    adaptador?: AdaptadorArmazenamento,
  ) {
    this.adaptador = adaptador ?? new AdaptadorArmazenamentoLocal();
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

    const nomeArquivo = `${randomUUID()}.webp`;
    await this.adaptador.gravar(`agora/${nomeArquivo}`, webpBuffer, { tipoConteudo: 'image/webp' });

    return {
      arquivo: nomeArquivo,
      url: `/arquivos/agora/${nomeArquivo}`,
    };
  }

  async abrir(arquivo: string): Promise<ArquivoAberto | null> {
    if (!NOME_VALIDO.test(arquivo)) return null;
    try {
      return await this.adaptador.abrir(`agora/${arquivo}`);
    } catch (erro) {
      this.logger.warn(`Não foi possível abrir foto do Agora ${arquivo}: ${(erro as Error).message}`);
      return null;
    }
  }
}
