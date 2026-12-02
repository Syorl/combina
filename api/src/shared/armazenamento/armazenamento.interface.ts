import type { Readable } from 'node:stream';

export const ARMAZENAMENTO_ADAPTADOR = Symbol('ARMAZENAMENTO_ADAPTADOR');

export type ModoArmazenamento = 'local' | 'gcs' | 's3';

export interface ArquivoAberto {
  fluxo: Readable;
  tamanho: number;
}

export interface OpcoesGravacao {
  tipoConteudo?: string;
  /** Por padrão `false`: recusa sobrescrever arquivo existente (`wx` / `ifGenerationMatch: 0`). */
  sobrescrever?: boolean;
}

/**
 * Contrato de armazenamento de arquivos enviados pelos usuários (portfólio, anexos do chat,
 * fotos de perfil, logo/capa e fotos do Combina Agora).
 *
 * O `caminhoRelativo` é sempre `<subpasta>/<nome-validado>` (ex.: `portfolio/<uuid>.webp`).
 */
export interface AdaptadorArmazenamento {
  readonly modo: ModoArmazenamento;
  gravar(caminhoRelativo: string, dados: Buffer, opcoes?: OpcoesGravacao): Promise<void>;
  abrir(caminhoRelativo: string): Promise<ArquivoAberto | null>;
  apagar(caminhoRelativo: string): Promise<void>;
}

const SEGMENTO_VALIDO = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;

/**
 * Normaliza e valida um caminho relativo (ex.: `portfolio/uuid.webp`).
 * Rejeita caminho absoluto, segmentos vazios, `..`, barras invertidas e caracteres de controle.
 */
export function normalizarCaminhoRelativo(caminhoRelativo: string): string {
  const bruto = caminhoRelativo.trim();
  if (!bruto || bruto.startsWith('/') || bruto.startsWith('\\') || bruto.includes('\\') || bruto.includes('\0')) {
    throw new Error('Caminho de arquivo inválido');
  }
  const segmentos = bruto.split('/');
  if (segmentos.length === 0 || segmentos.some((s) => !s || s === '.' || s === '..' || !SEGMENTO_VALIDO.test(s))) {
    throw new Error('Caminho de arquivo inválido');
  }
  return segmentos.join('/');
}
