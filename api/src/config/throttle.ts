const PADRAO = 5;
const MAXIMO_EM_PRODUCAO = 100;

/** Limite por minuto das rotas sensíveis de auth (`THROTTLE_AUTH_LIMITE`, padrão 5). Lido a cada requisição. */
export function limiteAuth(): number {
  const bruto = process.env.THROTTLE_AUTH_LIMITE;
  const valor = bruto ? Number(bruto) : PADRAO;
  return Number.isInteger(valor) && valor >= 1 ? valor : PADRAO;
}

/** Usado nos decoradores `@Throttle` das rotas que aceitam senha ou disparam e-mail. */
export const LIMITE_SENSIVEL = { default: { limit: () => limiteAuth(), ttl: 60_000 } };

/** Valida `THROTTLE_AUTH_LIMITE` na inicialização; em produção recusa mais de 100 por minuto. */
export function validarLimiteAuth(config: Record<string, unknown>): void {
  const bruto = config.THROTTLE_AUTH_LIMITE;
  if (bruto === undefined || bruto === '') return;
  const valor = Number(bruto);
  if (!Number.isInteger(valor) || valor < 1) {
    throw new Error(`THROTTLE_AUTH_LIMITE inválido: ${String(bruto)}. Use um inteiro maior ou igual a 1.`);
  }
  if (config.NODE_ENV === 'production' && valor > MAXIMO_EM_PRODUCAO) {
    throw new Error(`THROTTLE_AUTH_LIMITE=${valor} é alto demais para produção (máximo ${MAXIMO_EM_PRODUCAO}).`);
  }
}
