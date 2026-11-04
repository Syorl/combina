/**
 * “Continuar de onde parou”: guarda, só neste aparelho (`localStorage`), a última página aberta de cada tipo
 * (evento, contratação, conversa). Nada sai do navegador; sem armazenamento, o recurso simplesmente não aparece.
 */
const CHAVE = 'combina:recentes';

export type TipoRecente = 'evento' | 'contratacao' | 'conversa';
export interface Recente {
  href: string;
  titulo: string;
  em: number;
}

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const REGRAS: Array<[TipoRecente, RegExp]> = [
  ['evento', new RegExp(`^/organizador/eventos/${UUID}$`, 'i')],
  ['contratacao', new RegExp(`^/(organizador|fornecedor)/contratacoes/${UUID}$`, 'i')],
  ['conversa', new RegExp(`^/(organizador|fornecedor)/solicitacoes/${UUID}$`, 'i')],
];

const VALIDADE_MS = 14 * 24 * 3600 * 1000;

/** Lê os recentes ainda válidos (14 dias). */
export function lerRecentes(): Partial<Record<TipoRecente, Recente>> {
  try {
    const todos = JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Partial<Record<TipoRecente, Recente>>;
    const agora = Date.now();
    return Object.fromEntries(Object.entries(todos).filter(([, r]) => r && agora - r.em < VALIDADE_MS));
  } catch {
    return {};
  }
}

/** Chamada a cada página aberta; só registra as de detalhe de evento, contratação e conversa. */
export function lembrarPagina(caminho: string, titulo: string): void {
  const regra = REGRAS.find(([, r]) => r.test(caminho));
  if (!regra) return;
  try {
    const atual = lerRecentes();
    atual[regra[0]] = { href: caminho, titulo, em: Date.now() };
    localStorage.setItem(CHAVE, JSON.stringify(atual));
    window.dispatchEvent(new Event('combina:recentes'));
  } catch {
    /* sem armazenamento */
  }
}
