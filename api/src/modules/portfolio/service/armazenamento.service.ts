import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  ARMAZENAMENTO_ADAPTADOR,
  AdaptadorArmazenamentoLocal,
  type AdaptadorArmazenamento,
  type ArquivoAberto,
} from '../../../shared/armazenamento';

const NOME_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;
/** Fotos da carga de demonstração (seed-demo): nome fixo, sem barra nem ponto extra, então sem risco de caminho. */
const NOME_DEMO = /^demo_foto_\d{1,3}_\d(_thumb)?\.webp$/;

/**
 * Armazenamento das fotos do portfólio (disco local ou Cloud Storage via adaptador configurado por `ARMAZENAMENTO`).
 * Os nomes são sempre gerados aqui (UUID.webp); o nome enviado pelo cliente nunca é usado.
 */
@Injectable()
export class ArmazenamentoService {
  private readonly logger = new Logger(ArmazenamentoService.name);
  private readonly adaptador: AdaptadorArmazenamento;

  constructor(
    @Optional()
    @Inject(ARMAZENAMENTO_ADAPTADOR)
    adaptador?: AdaptadorArmazenamento,
  ) {
    this.adaptador = adaptador ?? new AdaptadorArmazenamentoLocal();
  }

  nomeValido(nome: string): boolean {
    return NOME_VALIDO.test(nome) || NOME_DEMO.test(nome);
  }

  novoNome(): string {
    return `${randomUUID()}.webp`;
  }

  private chave(nome: string): string {
    if (!this.nomeValido(nome)) throw new Error('Nome de arquivo inválido');
    return `portfolio/${nome}`;
  }

  async gravar(nome: string, dados: Buffer): Promise<void> {
    await this.adaptador.gravar(this.chave(nome), dados, { tipoConteudo: 'image/webp' });
  }

  async apagar(...nomes: string[]): Promise<void> {
    for (const nome of nomes) {
      try {
        await this.adaptador.apagar(this.chave(nome));
      } catch (erro) {
        this.logger.warn(`Não foi possível apagar ${nome}: ${(erro as Error).message}`);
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
