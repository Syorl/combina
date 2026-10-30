import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { createReadStream, type ReadStream } from 'node:fs';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';

const NOME_VALIDO = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.webp$/;

/**
 * Armazenamento em disco no volume `uploads` (fora de qualquer pasta servida ou executável).
 * Os nomes são sempre gerados aqui (UUID.webp); o nome enviado pelo cliente nunca é usado.
 */
@Injectable()
export class ArmazenamentoService {
  private readonly logger = new Logger(ArmazenamentoService.name);

  /** Lido a cada uso, para os testes poderem apontar para uma pasta temporária. */
  private raiz(): string {
    return resolve(process.env.UPLOADS_DIR ?? join(process.cwd(), 'uploads'), 'portfolio');
  }

  nomeValido(nome: string): boolean {
    return NOME_VALIDO.test(nome);
  }

  novoNome(): string {
    return `${randomUUID()}.webp`;
  }

  private caminho(nome: string): string {
    if (!this.nomeValido(nome)) throw new Error('Nome de arquivo inválido');
    const completo = resolve(this.raiz(), nome);
    // Defesa extra contra travessia de diretório, mesmo com o nome já validado.
    if (!completo.startsWith(this.raiz() + sep)) throw new Error('Caminho fora da pasta de uploads');
    return completo;
  }

  async gravar(nome: string, dados: Buffer): Promise<void> {
    await mkdir(this.raiz(), { recursive: true });
    await writeFile(this.caminho(nome), dados, { flag: 'wx', mode: 0o640 });
  }

  async apagar(...nomes: string[]): Promise<void> {
    for (const nome of nomes) {
      try {
        await rm(this.caminho(nome), { force: true });
      } catch (erro) {
        this.logger.warn(`Não foi possível apagar ${nome}: ${(erro as Error).message}`);
      }
    }
  }

  async abrir(nome: string): Promise<{ fluxo: ReadStream; tamanho: number } | null> {
    try {
      const caminho = this.caminho(nome);
      const info = await stat(caminho);
      return info.isFile() ? { fluxo: createReadStream(caminho), tamanho: info.size } : null;
    } catch {
      return null;
    }
  }
}
