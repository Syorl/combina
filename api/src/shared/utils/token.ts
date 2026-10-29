import { createHash, randomBytes } from 'node:crypto';

/** Token opaco para links enviados por e-mail (256 bits, seguro para URL). */
export function gerarTokenAleatorio(): string {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
