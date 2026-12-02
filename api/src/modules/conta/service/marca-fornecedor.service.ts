import { BadRequestException, Inject, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import {
  ARMAZENAMENTO_ADAPTADOR,
  AdaptadorArmazenamentoLocal,
  type AdaptadorArmazenamento,
  type ArquivoAberto,
} from '../../../shared/armazenamento';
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
  private readonly adaptador: AdaptadorArmazenamento;

  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(ARMAZENAMENTO_ADAPTADOR)
    adaptador?: AdaptadorArmazenamento,
  ) {
    this.adaptador = adaptador ?? new AdaptadorArmazenamentoLocal();
  }

  private chave(nome: string): string {
    if (!NOME_VALIDO.test(nome)) throw new Error('Nome de arquivo inválido');
    return `marca/${nome}`;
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
    await this.adaptador.gravar(this.chave(nome), dados, { tipoConteudo: 'image/webp' });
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
      await this.adaptador.apagar(this.chave(url.slice(PREFIXO_URL.length)));
    } catch (erro) {
      this.logger.warn(`Não foi possível apagar a imagem antiga: ${(erro as Error).message}`);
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
