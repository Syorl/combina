import * as crypto from 'node:crypto';

/**
 * Gera um código aleatório URL-safe para convite público com no mínimo 128 bits de entropia.
 * 16 bytes = 128 bits geram 32 hexadecimais, seguros para URLs.
 */
export function gerarCodigoConvite(): string {
  return crypto.randomBytes(16).toString('hex');
}

/**
 * Gera um token de participante com 256 bits de entropia (32 bytes em hex = 64 chars).
 */
export function gerarTokenParticipante(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Gera o hash SHA-256 do token para armazenamento seguro no banco de dados.
 */
export function hashTokenParticipante(token: string): string {
  return crypto.createHash('sha256').update(token.trim()).digest('hex');
}

/**
 * Verifica se a votação/prazo do grupo está ativo ou já expirou.
 */
export function verificarPrazoVotacaoExpirado(expiraEm: Date | string, agora: Date = new Date()): boolean {
  const dataExpira = typeof expiraEm === 'string' ? new Date(expiraEm) : expiraEm;
  return agora.getTime() > dataExpira.getTime();
}

/**
 * Verifica se o token de participante ainda é válido (expira 48h após o encerramento do prazo).
 */
export function verificarTokenParticipanteExpirado(
  expiraEm: Date | string,
  agora: Date = new Date(),
): boolean {
  const dataExpira = typeof expiraEm === 'string' ? new Date(expiraEm) : expiraEm;
  const expiracaoTokenMs = dataExpira.getTime() + 48 * 60 * 60 * 1000;
  return agora.getTime() > expiracaoTokenMs;
}
