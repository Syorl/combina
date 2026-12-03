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

// ---- Turma na mesma rede (f7-17) ------------------------------------------------------------------------------------

const GLOBAL_PADRAO = 100;
const GLOBAL_MAXIMO = 100_000;
const AUTH_IP_PADRAO = 60;
const FATOR_INTERNO_PADRAO = 50;
const FATOR_USUARIO_PADRAO = 10;

function inteiroPositivo(bruto: string | undefined, padrao: number): number {
  const valor = bruto ? Number(bruto) : padrao;
  return Number.isInteger(valor) && valor >= 1 ? valor : padrao;
}

/** Limite global por minuto e por IP (`THROTTLE_GLOBAL_LIMITE`, padrão 100; "modo apresentação": 2000). */
export const limiteGlobal = (): number => inteiroPositivo(process.env.THROTTLE_GLOBAL_LIMITE, GLOBAL_PADRAO);

/** Teto por minuto e por IP só para as rotas de auth (`THROTTLE_AUTH_IP_LIMITE`, padrão 60): contém varredura de e-mails. */
export const limiteAuthPorIp = (): number => inteiroPositivo(process.env.THROTTLE_AUTH_IP_LIMITE, AUTH_IP_PADRAO);

/** Quantas vezes o limite de cada rota vale para o servidor do front (`THROTTLE_INTERNO_FATOR`, padrão 50). */
export const fatorInterno = (): number => inteiroPositivo(process.env.THROTTLE_INTERNO_FATOR, FATOR_INTERNO_PADRAO);

/**
 * Quantas vezes o limite global vale para cada pessoa logada (`THROTTLE_USUARIO_FATOR`, padrão 10 = 1000/min).
 * Uma tela do app faz de 10 a 20 chamadas à API; com só 100/min, quem navegava rápido levava 429 no /auth/me
 * e caía no login. Rotas com limite próprio (senha, e-mail) não mudam.
 */
export const fatorUsuario = (): number => inteiroPositivo(process.env.THROTTLE_USUARIO_FATOR, FATOR_USUARIO_PADRAO);

/** Valida `THROTTLE_GLOBAL_LIMITE`, `THROTTLE_AUTH_IP_LIMITE`, `THROTTLE_INTERNO_FATOR`, `THROTTLE_USUARIO_FATOR` e `INTERNO_SEGREDO` na inicialização. */
export function validarLimitesTurma(config: Record<string, unknown>): void {
  for (const chave of ['THROTTLE_GLOBAL_LIMITE', 'THROTTLE_AUTH_IP_LIMITE', 'THROTTLE_INTERNO_FATOR', 'THROTTLE_USUARIO_FATOR']) {
    const bruto = config[chave];
    if (bruto === undefined || bruto === '') continue;
    const valor = Number(bruto);
    if (!Number.isInteger(valor) || valor < 1) {
      throw new Error(`${chave} inválido: ${String(bruto)}. Use um inteiro maior ou igual a 1.`);
    }
    if (valor > GLOBAL_MAXIMO) throw new Error(`${chave}=${valor} é alto demais (máximo ${GLOBAL_MAXIMO}).`);
  }
  const segredo = config.INTERNO_SEGREDO;
  if (typeof segredo === 'string' && segredo !== '' && segredo.length < 16) {
    throw new Error('INTERNO_SEGREDO muito curto: use pelo menos 16 caracteres (ou deixe vazio para desligar).');
  }
}
