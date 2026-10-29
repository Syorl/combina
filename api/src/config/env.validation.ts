const OBRIGATORIAS = ['DATABASE_URL', 'JWT_SECRET'] as const;

/**
 * Falha cedo na inicialização se alguma variável essencial estiver ausente,
 * em vez de deixar a API subir e quebrar na primeira requisição.
 */
export function validarEnv(config: Record<string, unknown>): Record<string, unknown> {
  const faltando = OBRIGATORIAS.filter((chave) => !config[chave]);
  if (faltando.length > 0) {
    throw new Error(`Variáveis de ambiente obrigatórias ausentes: ${faltando.join(', ')}`);
  }

  const modoPagamento = config.PAGAMENTO_MODO;
  if (modoPagamento && modoPagamento !== 'simulado') {
    throw new Error(`PAGAMENTO_MODO inválido: ${modoPagamento}. Apenas o modo 'simulado' é suportado.`);
  }

  return config;
}
