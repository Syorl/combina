import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb) as (senha: string, salt: Buffer, tamanho: number) => Promise<Buffer>;

const TAMANHO_CHAVE = 64;
const PREFIXO = 'scrypt';

/** Gera `scrypt$<salt hex>$<hash hex>`. */
export async function gerarHashSenha(senha: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(senha, salt, TAMANHO_CHAVE);
  return `${PREFIXO}$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export async function verificarSenha(senha: string, armazenado: string): Promise<boolean> {
  const [prefixo, saltHex, hashHex] = armazenado.split('$');
  if (prefixo !== PREFIXO || !saltHex || !hashHex) {
    return false;
  }
  const esperado = Buffer.from(hashHex, 'hex');
  const calculado = await scrypt(senha, Buffer.from(saltHex, 'hex'), esperado.length);
  return timingSafeEqual(esperado, calculado);
}
