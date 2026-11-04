import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { createReadStream, type ReadStream } from 'node:fs';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import sharp from 'sharp';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { detectarTipo } from '../../portfolio/service/imagem';

export type TipoMarca = 'logo' | 'capa';

export const TAMANHO_MAXIMO_MARCA = 5 * 1024 * 1024;
const MAX_PIXELS = 40_000_000;
const NOME_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;
const PREFIXO_URL = '/arquivos/marca/';

/**
 * Logo (quadrada, 512 px) e capa (1920×640) do fornecedor, pelo mesmo cuidado do portfólio: o tipo vem dos bytes,
 * a imagem é reprocessada (orientação aplicada, EXIF/GPS descartados) e guardada como WebP com nome UUID gerado aqui.
 */
@Injectable()
export class MarcaFornecedorService {
  private readonly logger = new Logger(MarcaFornecedorService.name);

  constructor(private readonly prisma: PrismaService) {}

  private raiz(): string {
    return resolve(process.env.UPLOADS_DIR ?? join(process.cwd(), 'uploads'), 'marca');
  }

  private caminho(nome: string): string {
    if (!NOME_VALIDO.test(nome)) throw new Error('Nome de arquivo inválido');
    const completo = resolve(this.raiz(), nome);
    if (!completo.startsWith(this.raiz() + sep)) throw new Error('Caminho fora da pasta de uploads');
    return completo;
  }

  private async perfilDe(usuarioId: string) {
    const perfil = await this.prisma.perfilFornecedor.findUnique({ where: { usuarioId }, select: { id: true, logoUrl: true, capaUrl: true } });
    if (!perfil) throw new NotFoundException('Crie o perfil da sua loja antes de enviar imagens.');
    return perfil;
  }

  async enviar(usuarioId: string, tipo: TipoMarca, arquivo: Express.Multer.File | undefined): Promise<{ url: string }> {
    const perfil = await this.perfilDe(usuarioId);
    if (!arquivo || arquivo.size === 0) throw new BadRequestException('Escolha uma imagem.');
    if (arquivo.size > TAMANHO_MAXIMO_MARCA) throw new BadRequestException('A imagem deve ter no máximo 5 MB.');
    if (!detectarTipo(arquivo.buffer)) throw new BadRequestException('O arquivo não é uma imagem JPEG, PNG ou WebP válida.');

    let dados: Buffer;
    try {
      const base = sharp(arquivo.buffer, { limitInputPixels: MAX_PIXELS, failOn: 'error' }).rotate();
      dados = await (tipo === 'logo'
        ? base.resize({ width: 512, height: 512, fit: 'cover', position: 'attention' })
        : base.resize({ width: 1920, height: 640, fit: 'cover', position: 'attention' })
      )
        .webp({ quality: 85 })
        .toBuffer();
    } catch {
      throw new BadRequestException('Não foi possível ler a imagem. Tente outra.');
    }

    const nome = `${randomUUID()}.webp`;
    await mkdir(this.raiz(), { recursive: true });
    await writeFile(this.caminho(nome), dados, { flag: 'wx', mode: 0o640 });
    const url = `${PREFIXO_URL}${nome}`;
    const anterior = tipo === 'logo' ? perfil.logoUrl : perfil.capaUrl;
    await this.prisma.perfilFornecedor.update({ where: { id: perfil.id }, data: tipo === 'logo' ? { logoUrl: url } : { capaUrl: url } });
    await this.apagarArquivo(anterior);
    return { url };
  }

  async remover(usuarioId: string, tipo: TipoMarca): Promise<void> {
    const perfil = await this.perfilDe(usuarioId);
    await this.prisma.perfilFornecedor.update({ where: { id: perfil.id }, data: tipo === 'logo' ? { logoUrl: null } : { capaUrl: null } });
    await this.apagarArquivo(tipo === 'logo' ? perfil.logoUrl : perfil.capaUrl);
  }

  private async apagarArquivo(url?: string | null): Promise<void> {
    if (!url?.startsWith(PREFIXO_URL)) return;
    try {
      await rm(this.caminho(url.slice(PREFIXO_URL.length)), { force: true });
    } catch (erro) {
      this.logger.warn(`Não foi possível apagar a imagem antiga: ${(erro as Error).message}`);
    }
  }

  async abrir(nome: string): Promise<{ fluxo: ReadStream; tamanho: number } | null> {
    if (!NOME_VALIDO.test(nome)) return null;
    try {
      const info = await stat(this.caminho(nome));
      return info.isFile() ? { fluxo: createReadStream(this.caminho(nome)), tamanho: info.size } : null;
    } catch {
      return null;
    }
  }
}
