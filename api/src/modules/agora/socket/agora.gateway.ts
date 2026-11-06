import {
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import type { Subscription } from 'rxjs';
import { AgoraSocketService, type EventoSocketAgora } from './agora-socket.service';

@WebSocketGateway({ cors: true })
export class AgoraGateway implements OnModuleInit, OnModuleDestroy {
  @WebSocketServer() server!: Server;

  private readonly logger = new Logger(AgoraGateway.name);
  private assinatura?: Subscription;

  constructor(private readonly socketService: AgoraSocketService) {}

  onModuleInit(): void {
    this.assinatura = this.socketService.eventos$.subscribe((evento: EventoSocketAgora) => {
      try {
        if (!this.server) return;

        const nomeEvento = `agora:${evento.tipo}`;
        const carga = {
          acao: evento.acao,
          id: evento.id,
          codigo: evento.codigo,
          ...evento.dados,
        };

        // Emite para a sala específica do recurso (se houver código ou id)
        if (evento.tipo === 'grupo' && evento.codigo) {
          this.server.to(`agora:grupo:${evento.codigo}`).emit(nomeEvento, carga);
        }
        if (evento.id) {
          this.server.to(`agora:${evento.tipo}:${evento.id}`).emit(nomeEvento, carga);
        }

        // Emite para os usuários destinatários específicos
        if (evento.destinatarios && evento.destinatarios.length > 0) {
          for (const usuarioId of evento.destinatarios) {
            this.server.to(`usuario:${usuarioId}`).emit(nomeEvento, carga);
          }
        }
      } catch (err) {
        this.logger.warn(`Erro ao despachar evento websocket ${evento.tipo}: ${err instanceof Error ? err.message : 'erro'}`);
      }
    });
  }

  onModuleDestroy(): void {
    this.assinatura?.unsubscribe();
  }

  @SubscribeMessage('agora:grupo:entrar')
  async entrarGrupo(
    @ConnectedSocket() socket: Socket,
    @MessageBody() corpo: { codigo?: string },
  ): Promise<{ ok: boolean }> {
    if (!corpo?.codigo || typeof corpo.codigo !== 'string') {
      return { ok: false };
    }
    await socket.join(`agora:grupo:${corpo.codigo.trim()}`);
    return { ok: true };
  }

  @SubscribeMessage('agora:chamado:entrar')
  async entrarChamado(
    @ConnectedSocket() socket: Socket,
    @MessageBody() corpo: { chamadoId?: string },
  ): Promise<{ ok: boolean }> {
    if (!corpo?.chamadoId || typeof corpo.chamadoId !== 'string') {
      return { ok: false };
    }
    await socket.join(`agora:chamado:${corpo.chamadoId.trim()}`);
    return { ok: true };
  }
}
