import { createReadStream } from 'node:fs';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import {
  normalizarCaminhoRelativo,
  type AdaptadorArmazenamento,
  type ArquivoAberto,
  type OpcoesGravacao,
} from './armazenamento.interface';

/**
 * Implementação em disco local no volume `uploads` (fora de qualquer pasta pública).
 * Padrão em desenvolvimento e em deploy em VPS com volume persistente.
 */
export class AdaptadorArmazenamentoLocal implements AdaptadorArmazenamento {
  readonly modo = 'local' as const;

  constructor(private readonly diretorioBase?: string) {}

  /** Lido a cada operação quando não fixado no construtor, para testes poderem trocar `UPLOADS_DIR`. */
  raiz(): string {
    return resolve(this.diretorioBase ?? process.env.UPLOADS_DIR ?? join(process.cwd(), 'uploads'));
  }

  resolverCaminho(caminhoRelativo: string): string {
    const normalizado = normalizarCaminhoRelativo(caminhoRelativo);
    const base = this.raiz();
    const completo = resolve(base, ...normalizado.split('/'));
    if (!completo.startsWith(base + sep)) {
      throw new Error('Caminho fora da pasta de uploads');
    }
    return completo;
  }

  async gravar(caminhoRelativo: string, dados: Buffer, opcoes?: OpcoesGravacao): Promise<void> {
    const destino = this.resolverCaminho(caminhoRelativo);
    await mkdir(dirname(destino), { recursive: true });
    await writeFile(destino, dados, {
      flag: opcoes?.sobrescrever ? 'w' : 'wx',
      mode: 0o640,
    });
  }

  async abrir(caminhoRelativo: string): Promise<ArquivoAberto | null> {
    try {
      const destino = this.resolverCaminho(caminhoRelativo);
      const info = await stat(destino);
      return info.isFile() ? { fluxo: createReadStream(destino), tamanho: info.size } : null;
    } catch {
      return null;
    }
  }

  async apagar(caminhoRelativo: string): Promise<void> {
    const destino = this.resolverCaminho(caminhoRelativo);
    await rm(destino, { force: true });
  }
}
