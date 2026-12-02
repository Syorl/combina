import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { Readable } from 'node:stream';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import {
  normalizarCaminhoRelativo,
  type AdaptadorArmazenamento,
  type ArquivoAberto,
  type OpcoesGravacao,
} from './armazenamento.interface';

export interface ClienteS3Minimo {
  send(comando: unknown): Promise<unknown>;
}

export interface ConfigArmazenamentoS3 {
  endpoint: string;
  regiao: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  /** Por padrão `true` (necessário para Supabase Storage S3 e MinIO). */
  forcePathStyle?: boolean;
  /** Prefixo opcional dentro do bucket (ex.: `uploads`). Sem barras nas pontas. */
  prefixo?: string;
  /** Cliente injetável para testes unitários sem acesso à rede. */
  cliente?: ClienteS3Minimo;
}

interface RespostaGetObjectMinima {
  Body?: unknown;
  ContentLength?: number;
}

/**
 * Implementação sobre API compatível com S3 (Supabase Storage, MinIO etc.) em bucket privado.
 * Nunca expõe URL pública: toda leitura passa pela API em streaming, após checagem de permissão.
 */
export class AdaptadorArmazenamentoS3 implements AdaptadorArmazenamento {
  readonly modo = 's3' as const;

  private readonly cliente: ClienteS3Minimo;
  private readonly bucket: string;
  private readonly prefixo: string;

  constructor(config: ConfigArmazenamentoS3) {
    const endpoint = config.endpoint.trim();
    const regiao = config.regiao.trim();
    const bucket = config.bucket.trim();
    const accessKeyId = config.accessKeyId.trim();
    const secretAccessKey = config.secretAccessKey.trim();

    if (!endpoint) throw new Error('S3_ENDPOINT é obrigatório quando ARMAZENAMENTO=s3.');
    validarUrlEndpointS3(endpoint);
    if (!regiao) throw new Error('S3_REGIAO é obrigatório quando ARMAZENAMENTO=s3.');
    if (!bucket) throw new Error('S3_BUCKET é obrigatório quando ARMAZENAMENTO=s3.');
    if (!accessKeyId) throw new Error('S3_ACCESS_KEY_ID é obrigatório quando ARMAZENAMENTO=s3.');
    if (!secretAccessKey) throw new Error('S3_SECRET_ACCESS_KEY é obrigatório quando ARMAZENAMENTO=s3.');

    const prefixoLimpo = (config.prefixo ?? '').trim().replace(/^\/+|\/+$/g, '');
    if (prefixoLimpo) {
      normalizarCaminhoRelativo(prefixoLimpo);
    }

    this.bucket = bucket;
    this.prefixo = prefixoLimpo;
    this.cliente =
      config.cliente ??
      (new S3Client({
        endpoint,
        region: regiao,
        forcePathStyle: config.forcePathStyle ?? true,
        credentials: {
          accessKeyId,
          secretAccessKey,
        },
        // Evita cabeçalhos CRC32 automáticos do AWS SDK v3.729+, não suportados pelo Supabase Storage S3.
        requestChecksumCalculation: 'WHEN_REQUIRED',
        responseChecksumValidation: 'WHEN_REQUIRED',
      }) as unknown as ClienteS3Minimo);
  }

  chaveObjeto(caminhoRelativo: string): string {
    const normalizado = normalizarCaminhoRelativo(caminhoRelativo);
    return this.prefixo ? `${this.prefixo}/${normalizado}` : normalizado;
  }

  async gravar(caminhoRelativo: string, dados: Buffer, opcoes?: OpcoesGravacao): Promise<void> {
    const comando = new PutObjectCommand({
      Bucket: this.bucket,
      Key: this.chaveObjeto(caminhoRelativo),
      Body: dados,
      ...(opcoes?.tipoConteudo ? { ContentType: opcoes.tipoConteudo } : {}),
      ...(opcoes?.sobrescrever ? {} : { IfNoneMatch: '*' }),
    });
    await this.cliente.send(comando);
  }

  async abrir(caminhoRelativo: string): Promise<ArquivoAberto | null> {
    try {
      const comando = new GetObjectCommand({
        Bucket: this.bucket,
        Key: this.chaveObjeto(caminhoRelativo),
      });
      const resposta = (await this.cliente.send(comando)) as RespostaGetObjectMinima;
      const fluxo = converterParaReadable(resposta?.Body);
      if (!fluxo) return null;
      const tamanho = Number(resposta?.ContentLength ?? 0);
      return { fluxo, tamanho };
    } catch (erro) {
      if (ehErroNaoEncontradoS3(erro)) return null;
      throw erro;
    }
  }

  async apagar(caminhoRelativo: string): Promise<void> {
    try {
      const comando = new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: this.chaveObjeto(caminhoRelativo),
      });
      await this.cliente.send(comando);
    } catch (erro) {
      if (ehErroNaoEncontradoS3(erro)) return;
      throw erro;
    }
  }
}

export function validarUrlEndpointS3(endpoint: string): void {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    throw new Error(`S3_ENDPOINT inválido: "${endpoint}". Informe uma URL http:// ou https://.`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error(`S3_ENDPOINT deve usar http:// ou https:// (recebido: "${endpoint}").`);
  }
}

function converterParaReadable(corpo: unknown): Readable | null {
  if (!corpo) return null;
  if (corpo instanceof Readable) return corpo;
  if (typeof (corpo as { getReader?: unknown }).getReader === 'function') {
    return Readable.fromWeb(corpo as WebReadableStream);
  }
  if (typeof (corpo as { transformToWebStream?: unknown }).transformToWebStream === 'function') {
    const webStream = (corpo as { transformToWebStream: () => WebReadableStream }).transformToWebStream();
    return Readable.fromWeb(webStream);
  }
  return null;
}

function ehErroNaoEncontradoS3(erro: unknown): boolean {
  if (!erro || typeof erro !== 'object') return false;
  const e = erro as {
    name?: unknown;
    Code?: unknown;
    code?: unknown;
    $metadata?: { httpStatusCode?: unknown };
  };
  const codigo = e.Code ?? e.code ?? e.name;
  if (codigo === 'NoSuchKey' || codigo === 'NotFound' || codigo === 'ENOENT' || codigo === 404 || codigo === '404') {
    return true;
  }
  return e.$metadata?.httpStatusCode === 404;
}
