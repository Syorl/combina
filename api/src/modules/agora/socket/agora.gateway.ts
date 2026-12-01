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
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AgoraSocketService, type EventoSocketAgora } from './agora-socket.service';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Teto de salas por conexão (o chat já tem o seu): impede uma conexão de assinar milhares de salas. */
const MAX_SALAS_AGORA_POR_SOCKET = 30;

// Sem `cors` aqui: a origem e o handshake (ticket) são definidos uma vez, no adaptador do chat (`ChatIoAdapter`).
@WebSocketGateway()
export class AgoraGateway implements OnModuleInit, OnModuleDestroy {
  @WebSocketServer() server!: Server;

  private readonly logger = new Logger(AgoraGateway.name);
  private assinatura?: Subscription;

  constructor(
    private readonly socketService: AgoraSocketService,
    private readonly prisma: PrismaService,
  ) {}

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
    if (!corpo?.codigo || typeof corpo.codigo !== 'string' || !/^[0-9a-f]{32}$/.test(corpo.codigo.trim())) {
      return { ok: false };
    }
    if (socket.rooms.size >= MAX_SALAS_AGORA_POR_SOCKET) {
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
    const chamadoId = typeof corpo?.chamadoId === 'string' ? corpo.chamadoId.trim() : '';
    const usuarioId = (socket.data as { usuario?: { id?: string } } | undefined)?.usuario?.id;
    if (!UUID.test(chamadoId) || !usuarioId) {
      return { ok: false };
    }
    // Só o cliente do chamado ou um fornecedor convidado a responder entra na sala (os eventos trazem valores e vencedor).
    const permitido = await this.prisma.chamadoAgora.findFirst({
      where: { id: chamadoId, OR: [{ clienteId: usuarioId }, { respostas: { some: { perfilFornecedor: { usuarioId } } } }] },
      select: { id: true },
    });
    if (!permitido) {
      return { ok: false };
    }
    if (socket.rooms.size >= MAX_SALAS_AGORA_POR_SOCKET) {
      return { ok: false };
    }
    await socket.join(`agora:chamado:${chamadoId}`);
    return { ok: true };
  }
}
