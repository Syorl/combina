import {
  interpretarForcePathStyle,
  interpretarModoArmazenamento,
  validarUrlEndpointS3,
} from '../shared/armazenamento';
import { validarLimiteAuth, validarLimitesTurma } from './throttle';

const OBRIGATORIAS = ['DATABASE_URL', 'JWT_SECRET'] as const;
const OBRIGATORIAS_SMTP = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_REMETENTE'] as const;
const OBRIGATORIAS_S3 = [
  'S3_ENDPOINT',
  'S3_REGIAO',
  'S3_BUCKET',
  'S3_ACCESS_KEY_ID',
  'S3_SECRET_ACCESS_KEY',
] as const;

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

  validarArmazenamento(config);
  validarEmail(config);
  validarAgoraDemo(config);
  validarDemoHabilitada(config);
  validarLimiteAuth(config);
  validarLimitesTurma(config);
  return config;
}

function validarArmazenamento(config: Record<string, unknown>): void {
  const modo = interpretarModoArmazenamento(config.ARMAZENAMENTO);
  if (modo === 'gcs') {
    const bucket = typeof config.GCS_BUCKET === 'string' ? config.GCS_BUCKET.trim() : '';
    if (!bucket) {
      throw new Error('ARMAZENAMENTO=gcs exige GCS_BUCKET.');
    }
    return;
  }
  if (modo === 's3') {
    const ausentes = OBRIGATORIAS_S3.filter((chave) => {
      const valor = config[chave];
      return typeof valor !== 'string' || valor.trim() === '';
    });
    if (ausentes.length > 0) {
      throw new Error(`ARMAZENAMENTO=s3 exige: ${ausentes.join(', ')}`);
    }
    validarUrlEndpointS3(String(config.S3_ENDPOINT).trim());
    interpretarForcePathStyle(config.S3_FORCE_PATH_STYLE);
  }
}

function validarDemoHabilitada(config: Record<string, unknown>): void {
  if (config.DEMO_HABILITADA === '1' && config.NODE_ENV === 'production') {
    // eslint-disable-next-line no-console
    console.warn(
      '[SEGURANÇA] DEMO_HABILITADA=1 foi ignorado porque NODE_ENV=production. Rota /demo e endpoints /dev/demo não podem ser ativados em produção.',
    );
  }
}

function validarAgoraDemo(config: Record<string, unknown>): void {
  if (config.AGORA_DEMO === '1' && config.NODE_ENV === 'production' && config.AGORA_DEMO_E2E !== '1') {
    // eslint-disable-next-line no-console
    console.warn(
      '[SEGURANÇA] AGORA_DEMO=1 foi ignorado porque NODE_ENV=production. Modo demo não pode ser ativado em produção.',
    );
  }
}

function validarEmail(config: Record<string, unknown>): void {
  const modo = config.EMAIL_MODO ?? 'simulado';
  if (modo === 'simulado') return;
  if (modo !== 'smtp') {
    throw new Error(`EMAIL_MODO inválido: ${String(modo)}. Use 'simulado' ou 'smtp'.`);
  }
  const ausentes = OBRIGATORIAS_SMTP.filter((chave) => !config[chave]);
  if (ausentes.length > 0) {
    throw new Error(`EMAIL_MODO=smtp exige: ${ausentes.join(', ')}`);
  }
  const porta = Number(config.SMTP_PORT);
  if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
    throw new Error(`SMTP_PORT inválida: ${String(config.SMTP_PORT)}`);
  }
  if (Boolean(config.SMTP_USUARIO) !== Boolean(config.SMTP_SENHA)) {
    throw new Error('Informe SMTP_USUARIO e SMTP_SENHA juntos (ou nenhum dos dois, para servidor sem autenticação).');
  }
  const seguro = config.SMTP_SEGURO;
  if (seguro !== undefined && seguro !== '' && seguro !== 'true' && seguro !== 'false') {
    throw new Error(`SMTP_SEGURO inválido: ${String(seguro)}. Use 'true' ou 'false'.`);
  }
}
