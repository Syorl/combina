import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { ServerOptions } from 'socket.io';

export function normalizarOrigensPermitidas(frontUrl: string, extras?: string): string[] {
  const brutas = [frontUrl, ...(extras ? extras.split(',') : [])];
  const unicas = new Set<string>();
  for (const item of brutas) {
    const limpa = item.trim().replace(/\/+$/, '');
    if (limpa) unicas.add(limpa);
  }
  return [...unicas];
}

/** Restringe a origem do socket às origens configuradas (`FRONT_URL` e `CORS_ORIGENS_EXTRAS`) e limita cada pacote. */
export class ChatIoAdapter extends IoAdapter {
  private readonly origensPermitidas: string[];

  constructor(app: INestApplicationContext, origens: string | string[]) {
    super(app);
    const lista = Array.isArray(origens) ? origens : [origens];
    this.origensPermitidas = lista.map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean);
  }

  origemPermitida(origem: string | undefined): boolean {
    if (!origem) return true;
    const limpa = origem.trim().replace(/\/+$/, '');
    return this.origensPermitidas.includes(limpa);
  }

  override createIOServer(porta: number, opcoes?: Partial<ServerOptions>) {
    const corsOrigin = this.origensPermitidas.length === 1 ? this.origensPermitidas[0] : this.origensPermitidas;
    const configuradas: Partial<ServerOptions> = {
      ...opcoes,
      cors: { origin: corsOrigin },
      maxHttpBufferSize: 16 * 1024,
      // Navegadores sempre enviam Origin; clientes sem Origin (não-navegador) ainda precisam de um ticket válido.
      allowRequest: (req, callback) => {
        callback(null, this.origemPermitida(req.headers.origin));
      },
    };
    return super.createIOServer(porta, configuradas as ServerOptions);
  }
}
