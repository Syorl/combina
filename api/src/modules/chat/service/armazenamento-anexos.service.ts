import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { join, resolve, sep } from 'node:path';
import sharp from 'sharp';
import { TipoAnexoMensagem } from '../../../generated/prisma/client';
import {
  ARMAZENAMENTO_ADAPTADOR,
  AdaptadorArmazenamentoLocal,
  type AdaptadorArmazenamento,
  type ArquivoAberto,
} from '../../../shared/armazenamento';

export const TAMANHO_MAXIMO_IMAGEM = 8 * 1024 * 1024; // 8 MB
export const TAMANHO_MAXIMO_PDF = 10 * 1024 * 1024; // 10 MB
export const MAXIMO_ANEXOS_POR_MENSAGEM = 4;

const MAX_LARGURA_IMAGEM = 1600;
const LARGURA_MINIATURA = 320;
const MAX_PIXELS = 40_000_000;

const NOME_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|pdf)$/;

export type FormatoDetectado = 'jpeg' | 'png' | 'webp' | 'pdf';

/**
 * Detecta o formato real do arquivo pelo seu conteúdo (magic bytes).
 * Extensão e Content-Type enviados pelo cliente são expressamente ignorados.
 */
export function detectarFormato(b: Buffer): FormatoDetectado | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.length >= 12 && b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp';
  if (b.length >= 5 && b.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf';
  return null;
}

export function sanitizarNomeArquivo(nome: string): string {
  const limpo = nome
    .replace(/[\r\n"\\/\0]/g, '_')
    .replace(/[^\x20-\x7E\p{L}\p{N}._-]/gu, '_')
    .trim();
  return limpo || 'anexo';
}

export interface AnexoProcessado {
  tipo: TipoAnexoMensagem;
  nomeOriginal: string;
  arquivoNome: string;
  miniaturaNome: string | null;
  dadosPrincipal: Buffer;
  dadosMiniatura: Buffer | null;
  mimeType: string;
  tamanho: number;
  largura: number | null;
  altura: number | null;
}

@Injectable()
export class ArmazenamentoAnexosService {
  private readonly logger = new Logger(ArmazenamentoAnexosService.name);
  private readonly adaptador: AdaptadorArmazenamento;

  constructor(
    @Optional()
    @Inject(ARMAZENAMENTO_ADAPTADOR)
    adaptador?: AdaptadorArmazenamento,
  ) {
    this.adaptador = adaptador ?? new AdaptadorArmazenamentoLocal();
  }

  /** Pasta de uploads do chat no volume local (mantida para defesa de caminhos e compatibilidade). */
  private raiz(): string {
    return resolve(process.env.UPLOADS_DIR ?? join(process.cwd(), 'uploads'), 'chat');
  }

  nomeValido(nome: string): boolean {
    return NOME_VALIDO.test(nome);
  }

  caminho(nome: string): string {
    if (!this.nomeValido(nome)) throw new Error('Nome de arquivo inválido');
    const completo = resolve(this.raiz(), nome);
    if (!completo.startsWith(this.raiz() + sep)) throw new Error('Caminho fora da pasta de uploads');
    return completo;
  }

  private chave(nome: string): string {
    if (!this.nomeValido(nome)) throw new Error('Nome de arquivo inválido');
    return `chat/${nome}`;
  }

  async processarArquivo(arquivo: Express.Multer.File): Promise<AnexoProcessado> {
    if (!arquivo || !arquivo.buffer || arquivo.buffer.length === 0) {
      throw new BadRequestException('Arquivo inválido ou vazio.');
    }

    const formato = detectarFormato(arquivo.buffer);
    if (!formato) {
      throw new BadRequestException(
        'Arquivo inválido ou não suportado. Envie apenas imagens (JPEG, PNG, WebP) ou documentos PDF.',
      );
    }

    const nomeOriginal = sanitizarNomeArquivo(arquivo.originalname || 'anexo');

    if (formato === 'pdf') {
      if (arquivo.buffer.length > TAMANHO_MAXIMO_PDF) {
        throw new HttpException('O arquivo PDF deve ter no máximo 10 MB.', HttpStatus.PAYLOAD_TOO_LARGE);
      }

      const arquivoNome = `${randomUUID()}.pdf`;
      return {
        tipo: TipoAnexoMensagem.PDF,
        nomeOriginal,
        arquivoNome,
        miniaturaNome: null,
        dadosPrincipal: arquivo.buffer,
        dadosMiniatura: null,
        mimeType: 'application/pdf',
        tamanho: arquivo.buffer.length,
        largura: null,
        altura: null,
      };
    }

    // Caso imagem (jpeg, png, webp)
    if (arquivo.buffer.length > TAMANHO_MAXIMO_IMAGEM) {
      throw new HttpException('A imagem deve ter no máximo 8 MB.', HttpStatus.PAYLOAD_TOO_LARGE);
    }

    try {
      const base = () => sharp(arquivo.buffer, { limitInputPixels: MAX_PIXELS, failOn: 'error' }).rotate();
      const principal = await base()
        .resize({ width: MAX_LARGURA_IMAGEM, height: MAX_LARGURA_IMAGEM, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer({ resolveWithObject: true });

      const miniatura = await base()
        .resize({ width: LARGURA_MINIATURA, height: LARGURA_MINIATURA, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer();

      const arquivoNome = `${randomUUID()}.webp`;
      const miniaturaNome = `${randomUUID()}.webp`;

      return {
        tipo: TipoAnexoMensagem.IMAGEM,
        nomeOriginal,
        arquivoNome,
        miniaturaNome,
        dadosPrincipal: principal.data,
        dadosMiniatura: miniatura,
        mimeType: 'image/webp',
        tamanho: principal.data.length,
        largura: principal.info.width,
        altura: principal.info.height,
      };
    } catch {
      throw new BadRequestException('Não foi possível ler ou processar a imagem enviada.');
    }
  }

  async gravarEmDisco(anexos: AnexoProcessado[]): Promise<void> {
    for (const a of anexos) {
      await this.adaptador.gravar(this.chave(a.arquivoNome), a.dadosPrincipal, { tipoConteudo: a.mimeType });
      if (a.miniaturaNome && a.dadosMiniatura) {
        await this.adaptador.gravar(this.chave(a.miniaturaNome), a.dadosMiniatura, { tipoConteudo: 'image/webp' });
      }
    }
  }

  async apagar(...nomes: string[]): Promise<void> {
    for (const nome of nomes) {
      if (!nome) continue;
      try {
        await this.adaptador.apagar(this.chave(nome));
      } catch (erro) {
        this.logger.warn(`Não foi possível apagar arquivo ${nome}: ${(erro as Error).message}`);
      }
    }
  }

  async abrir(nome: string): Promise<ArquivoAberto | null> {
    if (!this.nomeValido(nome)) return null;
    try {
      return await this.adaptador.abrir(this.chave(nome));
    } catch {
      return null;
    }
  }
}
