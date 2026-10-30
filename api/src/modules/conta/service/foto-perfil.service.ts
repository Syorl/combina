import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { createReadStream, type ReadStream } from 'node:fs';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';
import sharp from 'sharp';
import { AcaoAuditoria } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import { detectarTipo } from '../../portfolio/service/imagem';

export const TAMANHO_MAXIMO_FOTO_PERFIL = 2 * 1024 * 1024;
const LADO = 512;
const MAX_PIXELS = 40_000_000;
const NOME_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;
const PREFIXO_URL = '/arquivos/perfil/';

/**
 * Foto de perfil pelo mesmo cuidado do portfólio: o tipo vem dos bytes (não da extensão), a imagem é reprocessada
 * (orientação aplicada, EXIF/GPS descartados), recortada em quadrado e guardada como WebP com nome gerado aqui.
 */
@Injectable()
export class FotoPerfilService {
  private readonly logger = new Logger(FotoPerfilService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  private raiz(): string {
    return resolve(process.env.UPLOADS_DIR ?? join(process.cwd(), 'uploads'), 'perfil');
  }

  private caminho(nome: string): string {
    if (!NOME_VALIDO.test(nome)) throw new Error('Nome de arquivo inválido');
    const completo = resolve(this.raiz(), nome);
    if (!completo.startsWith(this.raiz() + sep)) throw new Error('Caminho fora da pasta de uploads');
    return completo;
  }

  async enviar(usuarioId: string, arquivo: Express.Multer.File | undefined): Promise<{ fotoUrl: string }> {
    if (!arquivo || arquivo.size === 0) throw new BadRequestException('Escolha uma imagem.');
    if (arquivo.size > TAMANHO_MAXIMO_FOTO_PERFIL) throw new BadRequestException('A foto deve ter no máximo 2 MB.');
    if (!detectarTipo(arquivo.buffer)) throw new BadRequestException('O arquivo não é uma imagem JPEG, PNG ou WebP válida.');

    let dados: Buffer;
    try {
      dados = await sharp(arquivo.buffer, { limitInputPixels: MAX_PIXELS, failOn: 'error' })
        .rotate()
        .resize({ width: LADO, height: LADO, fit: 'cover', position: 'attention' })
        .webp({ quality: 85 })
        .toBuffer();
    } catch {
      throw new BadRequestException('Não foi possível ler a imagem. Tente outra foto.');
    }

    const nome = `${randomUUID()}.webp`;
    await mkdir(this.raiz(), { recursive: true });
    await writeFile(this.caminho(nome), dados, { flag: 'wx', mode: 0o640 });

    const anterior = await this.prisma.usuario.findUnique({ where: { id: usuarioId }, select: { fotoUrl: true } });
    const fotoUrl = `${PREFIXO_URL}${nome}`;
    await this.prisma.usuario.update({ where: { id: usuarioId }, data: { fotoUrl } });
    await this.apagarArquivo(anterior?.fotoUrl);
    await this.auditoria.registrar({ acao: AcaoAuditoria.FOTO_PERFIL_ATUALIZADA, atorId: usuarioId, alvoTipo: 'usuario', alvoId: usuarioId });
    return { fotoUrl };
  }

  async remover(usuarioId: string): Promise<void> {
    const u = await this.prisma.usuario.findUnique({ where: { id: usuarioId }, select: { fotoUrl: true } });
    await this.prisma.usuario.update({ where: { id: usuarioId }, data: { fotoUrl: null } });
    await this.apagarArquivo(u?.fotoUrl);
  }

  private async apagarArquivo(fotoUrl?: string | null): Promise<void> {
    if (!fotoUrl?.startsWith(PREFIXO_URL)) return;
    try {
      await rm(this.caminho(fotoUrl.slice(PREFIXO_URL.length)), { force: true });
    } catch (erro) {
      this.logger.warn(`Não foi possível apagar a foto antiga: ${(erro as Error).message}`);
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
