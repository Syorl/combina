import type { AdaptadorArmazenamento, ModoArmazenamento } from './armazenamento.interface';
import { AdaptadorArmazenamentoGcs, type ClienteGcsMinimo } from './armazenamento-gcs.adaptador';
import { AdaptadorArmazenamentoLocal } from './armazenamento-local.adaptador';
import { AdaptadorArmazenamentoS3, type ClienteS3Minimo } from './armazenamento-s3.adaptador';

export interface EnvArmazenamento {
  ARMAZENAMENTO?: string;
  UPLOADS_DIR?: string;
  GCS_BUCKET?: string;
  GCS_PREFIXO?: string;
  S3_ENDPOINT?: string;
  S3_REGIAO?: string;
  S3_BUCKET?: string;
  S3_PREFIXO?: string;
  S3_ACCESS_KEY_ID?: string;
  S3_SECRET_ACCESS_KEY?: string;
  S3_FORCE_PATH_STYLE?: string;
}

export interface ClientesArmazenamentoTeste {
  gcs?: ClienteGcsMinimo;
  s3?: ClienteS3Minimo;
}

export function interpretarModoArmazenamento(valor: unknown): ModoArmazenamento {
  const texto = typeof valor === 'string' ? valor.trim().toLowerCase() : '';
  if (texto === '' || texto === 'local') return 'local';
  if (texto === 'gcs') return 'gcs';
  if (texto === 's3') return 's3';
  throw new Error(`ARMAZENAMENTO inválido: ${String(valor)}. Use 'local', 'gcs' ou 's3'.`);
}

export function interpretarForcePathStyle(valor: unknown): boolean {
  if (valor === undefined || valor === null) return true;
  if (typeof valor === 'boolean') return valor;
  const texto = String(valor).trim().toLowerCase();
  if (texto === '' || texto === 'true') return true;
  if (texto === 'false') return false;
  throw new Error(`S3_FORCE_PATH_STYLE inválido: ${String(valor)}. Use 'true' ou 'false'.`);
}

export function criarAdaptadorArmazenamento(
  env: EnvArmazenamento = process.env,
  clienteGcsOuTestes?: ClienteGcsMinimo | ClientesArmazenamentoTeste,
): AdaptadorArmazenamento {
  const modo = interpretarModoArmazenamento(env.ARMAZENAMENTO);
  if (modo === 'local') {
    return new AdaptadorArmazenamentoLocal(env.UPLOADS_DIR);
  }

  const clientes: ClientesArmazenamentoTeste =
    clienteGcsOuTestes && 'bucket' in clienteGcsOuTestes
      ? { gcs: clienteGcsOuTestes }
      : (clienteGcsOuTestes ?? {});

  if (modo === 'gcs') {
    const bucket = env.GCS_BUCKET?.trim() ?? '';
    if (!bucket) {
      throw new Error('ARMAZENAMENTO=gcs exige GCS_BUCKET.');
    }
    return new AdaptadorArmazenamentoGcs({
      bucket,
      prefixo: env.GCS_PREFIXO,
      cliente: clientes.gcs,
    });
  }

  return new AdaptadorArmazenamentoS3({
    endpoint: env.S3_ENDPOINT ?? '',
    regiao: env.S3_REGIAO ?? '',
    bucket: env.S3_BUCKET ?? '',
    prefixo: env.S3_PREFIXO,
    accessKeyId: env.S3_ACCESS_KEY_ID ?? '',
    secretAccessKey: env.S3_SECRET_ACCESS_KEY ?? '',
    forcePathStyle: interpretarForcePathStyle(env.S3_FORCE_PATH_STYLE),
    cliente: clientes.s3,
  });
}
