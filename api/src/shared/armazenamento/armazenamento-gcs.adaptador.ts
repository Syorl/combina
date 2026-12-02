import { Storage } from '@google-cloud/storage';
import type { Readable } from 'node:stream';
import {
  normalizarCaminhoRelativo,
  type AdaptadorArmazenamento,
  type ArquivoAberto,
  type OpcoesGravacao,
} from './armazenamento.interface';

export interface ArquivoGcsMinimo {
  save(
    data: Buffer,
    options?: {
      resumable?: boolean;
      contentType?: string;
      preconditionOpts?: { ifGenerationMatch?: number };
    },
  ): Promise<void>;
  exists(): Promise<[boolean]>;
  getMetadata(): Promise<[{ size?: string | number }]>;
  createReadStream(): Readable;
  delete(options?: { ignoreNotFound?: boolean }): Promise<unknown>;
}

export interface BucketGcsMinimo {
  file(name: string): ArquivoGcsMinimo;
}

export interface ClienteGcsMinimo {
  bucket(name: string): BucketGcsMinimo;
}

export interface ConfigArmazenamentoGcs {
  bucket: string;
  /** Prefixo opcional dentro do bucket (ex.: `uploads`). Sem barras nas pontas. */
  prefixo?: string;
  /** Cliente injetável para testes unitários sem acesso à rede. */
  cliente?: ClienteGcsMinimo;
}

/**
 * Implementação sobre Google Cloud Storage / Firebase Storage.
 * No Cloud Run usa Application Default Credentials (conta de serviço do serviço) automaticamente.
 */
export class AdaptadorArmazenamentoGcs implements AdaptadorArmazenamento {
  readonly modo = 'gcs' as const;

  private readonly bucket: BucketGcsMinimo;
  private readonly prefixo: string;

  constructor(config: ConfigArmazenamentoGcs) {
    const nomeBucket = config.bucket.trim();
    if (!nomeBucket) {
      throw new Error('GCS_BUCKET é obrigatório quando ARMAZENAMENTO=gcs.');
    }
    const prefixoLimpo = (config.prefixo ?? '').trim().replace(/^\/+|\/+$/g, '');
    if (prefixoLimpo) {
      normalizarCaminhoRelativo(prefixoLimpo);
    }
    this.prefixo = prefixoLimpo;
    const cliente: ClienteGcsMinimo = config.cliente ?? (new Storage() as unknown as ClienteGcsMinimo);
    this.bucket = cliente.bucket(nomeBucket);
  }

  chaveObjeto(caminhoRelativo: string): string {
    const normalizado = normalizarCaminhoRelativo(caminhoRelativo);
    return this.prefixo ? `${this.prefixo}/${normalizado}` : normalizado;
  }

  async gravar(caminhoRelativo: string, dados: Buffer, opcoes?: OpcoesGravacao): Promise<void> {
    const arquivo = this.bucket.file(this.chaveObjeto(caminhoRelativo));
    await arquivo.save(dados, {
      resumable: false,
      ...(opcoes?.tipoConteudo ? { contentType: opcoes.tipoConteudo } : {}),
      ...(opcoes?.sobrescrever ? {} : { preconditionOpts: { ifGenerationMatch: 0 } }),
    });
  }

  async abrir(caminhoRelativo: string): Promise<ArquivoAberto | null> {
    try {
      const arquivo = this.bucket.file(this.chaveObjeto(caminhoRelativo));
      const [existe] = await arquivo.exists();
      if (!existe) return null;
      const [meta] = await arquivo.getMetadata();
      const tamanho = Number(meta.size ?? 0);
      return { fluxo: arquivo.createReadStream(), tamanho };
    } catch (erro) {
      if (ehErroNaoEncontrado(erro)) return null;
      throw erro;
    }
  }

  async apagar(caminhoRelativo: string): Promise<void> {
    const arquivo = this.bucket.file(this.chaveObjeto(caminhoRelativo));
    await arquivo.delete({ ignoreNotFound: true });
  }
}

function ehErroNaoEncontrado(erro: unknown): boolean {
  if (!erro || typeof erro !== 'object') return false;
  const codigo = (erro as { code?: unknown }).code;
  return codigo === 404 || codigo === '404' || codigo === 'ENOENT';
}
