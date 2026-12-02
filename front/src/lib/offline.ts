import 'server-only';
import { createHash } from 'node:crypto';

/** Identificador do dono do cache offline: hash curto do id (não revela o id nem tem relação com a sessão). */
export function idOffline(usuarioId: string): string {
  return createHash('sha256').update(`combina-offline:${usuarioId}`).digest('hex').slice(0, 32);
}
