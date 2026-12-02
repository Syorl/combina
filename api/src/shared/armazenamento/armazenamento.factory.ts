import type { AdaptadorArmazenamento, ModoArmazenamento } from './armazenamento.interface';
import { AdaptadorArmazenamentoGcs, type ClienteGcsMinimo } from './armazenamento-gcs.adaptador';
import { AdaptadorArmazenamentoLocal } from './armazenamento-local.adaptador';

export interface EnvArmazenamento {
  ARMAZENAMENTO?: string;
  UPLOADS_DIR?: string;
  GCS_BUCKET?: string;
  GCS_PREFIXO?: string;
}

export function interpretarModoArmazenamento(valor: unknown): ModoArmazenamento {
  const texto = typeof valor === 'string' ? valor.trim().toLowerCase() : '';
  if (texto === '' || texto === 'local') return 'local';
  if (texto === 'gcs') return 'gcs';
  throw new Error(`ARMAZENAMENTO inválido: ${String(valor)}. Use 'local' ou 'gcs'.`);
}

export function criarAdaptadorArmazenamento(
  env: EnvArmazenamento = process.env,
  clienteGcs?: ClienteGcsMinimo,
): AdaptadorArmazenamento {
  const modo = interpretarModoArmazenamento(env.ARMAZENAMENTO);
  if (modo === 'local') {
    return new AdaptadorArmazenamentoLocal(env.UPLOADS_DIR);
  }
  const bucket = env.GCS_BUCKET?.trim() ?? '';
  if (!bucket) {
    throw new Error('ARMAZENAMENTO=gcs exige GCS_BUCKET.');
  }
  return new AdaptadorArmazenamentoGcs({
    bucket,
    prefixo: env.GCS_PREFIXO,
    cliente: clienteGcs,
  });
}
