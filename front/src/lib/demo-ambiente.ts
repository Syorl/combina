import fs from 'node:fs';

/**
 * Lê o NODE_ENV original do processo.
 * Em containers Linux, o Next.js standalone sobrescreve `process.env.NODE_ENV = 'production'`
 * no topo de `server.js`. Para consultar o ambiente real configurado no container (ex.: 'test', 'staging'),
 * consultamos `/proc/self/environ` se disponível.
 */
function obterNodeEnvReal(): string {
  if (process.env.APP_ENV) {
    return process.env.APP_ENV;
  }

  try {
    if (fs.existsSync('/proc/self/environ')) {
      const conteudo = fs.readFileSync('/proc/self/environ', 'utf8');
      const entradas = conteudo.split('\0');
      for (const entrada of entradas) {
        if (entrada.startsWith('NODE_ENV=')) {
          return entrada.slice('NODE_ENV='.length).trim();
        }
      }
    }
  } catch {
    // Fallback caso /proc/self/environ não esteja acessível (ex.: Windows)
  }

  return process.env.NODE_ENV || 'development';
}

export function isDemoAtiva(): boolean {
  const habilitada =
    process.env.DEMO_HABILITADA === '1' ||
    process.env.DEMO_HABILITADA === 'true' ||
    process.env.NEXT_PUBLIC_DEMO_HABILITADA === '1' ||
    process.env.NEXT_PUBLIC_DEMO_HABILITADA === 'true';

  if (!habilitada) {
    return false;
  }

  const nodeEnv = obterNodeEnvReal();
  if (nodeEnv === 'production') {
    return false;
  }

  return true;
}
