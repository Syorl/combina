import { BadRequestException, Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { AcaoAuditoria } from '../../../generated/prisma/client';
import {
  ARMAZENAMENTO_ADAPTADOR,
  AdaptadorArmazenamentoLocal,
  type AdaptadorArmazenamento,
  type ArquivoAberto,
} from '../../../shared/armazenamento';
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
  private readonly adaptador: AdaptadorArmazenamento;

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
    @Optional()
    @Inject(ARMAZENAMENTO_ADAPTADOR)
    adaptador?: AdaptadorArmazenamento,
  ) {
    this.adaptador = adaptador ?? new AdaptadorArmazenamentoLocal();
  }

  private chave(nome: string): string {
    if (!NOME_VALIDO.test(nome)) throw new Error('Nome de arquivo inválido');
    return `perfil/${nome}`;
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
    await this.adaptador.gravar(this.chave(nome), dados, { tipoConteudo: 'image/webp' });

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
      await this.adaptador.apagar(this.chave(fotoUrl.slice(PREFIXO_URL.length)));
    } catch (erro) {
      this.logger.warn(`Não foi possível apagar a foto antiga: ${(erro as Error).message}`);
    }
  }

  async abrir(nome: string): Promise<ArquivoAberto | null> {
    if (!NOME_VALIDO.test(nome)) return null;
    try {
      return await this.adaptador.abrir(this.chave(nome));
    } catch {
      return null;
    }
  }
}
