import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { ServerOptions } from 'socket.io';

/** Restringe a origem do socket a `FRONT_URL` e limita o tamanho de cada pacote. */
export class ChatIoAdapter extends IoAdapter {
  constructor(
    app: INestApplicationContext,
    private readonly origemPermitida: string,
  ) {
    super(app);
  }

  override createIOServer(porta: number, opcoes?: Partial<ServerOptions>) {
    const configuradas: Partial<ServerOptions> = {
      ...opcoes,
      cors: { origin: this.origemPermitida },
      maxHttpBufferSize: 16 * 1024,
      // Navegadores sempre enviam Origin; clientes sem Origin (não-navegador) ainda precisam de um ticket válido.
      allowRequest: (req, callback) => {
        const origem = req.headers.origin;
        callback(null, !origem || origem === this.origemPermitida);
      },
    };
    return super.createIOServer(porta, configuradas as ServerOptions);
  }
}
