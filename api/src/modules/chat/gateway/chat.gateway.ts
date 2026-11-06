import { Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayDisconnect,
  type OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Server, Socket } from 'socket.io';
import type { Subscription } from 'rxjs';
import { ConversasService } from '../../conversas/service/conversas.service';
import { ChatService, type MensagemPublica } from '../service/chat.service';
import { PresencaService, salaDaConversa } from '../service/presenca.service';
import { TicketsService, type UsuarioSocket } from '../service/tickets.service';

const MAX_SALAS_POR_SOCKET = 20;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ERRO_GENERICO = { ok: false, erro: 'Não foi possível concluir a operação.' } as const;

interface DadosSocket {
  usuario: UsuarioSocket;
  salas: Set<string>;
}

type SocketChat = Socket<Record<string, never>, Record<string, never>, Record<string, never>, DadosSocket>;

const idDe = (corpo: unknown): string | null => {
  const id = (corpo as { solicitacaoId?: unknown } | null)?.solicitacaoId;
  return typeof id === 'string' && UUID.test(id) ? id : null;
};

/**
 * Chat em tempo real (socket.io). Autenticação no handshake com ticket de uso único (`auth.ticket`);
 * a sala de uma conversa só é liberada depois de checar o acesso. Erros em eventos não revelam se a conversa existe.
 */
@WebSocketGateway()
export class ChatGateway implements OnGatewayInit, OnGatewayDisconnect, OnModuleInit, OnModuleDestroy {
  @WebSocketServer() server!: Server;

  private readonly logger = new Logger(ChatGateway.name);
  private assinaturas: Subscription[] = [];

  emitirParaUsuario(usuarioId: string, evento: string, dados: unknown): void {
    try {
      this.server?.to(`usuario:${usuarioId}`).emit(evento, dados);
    } catch (erro) {
      this.logger.warn(`Falha ao emitir ${evento} para usuario:${usuarioId}: ${erro instanceof Error ? erro.message : 'erro'}`);
    }
  }

  emitirParaSala(sala: string, evento: string, dados: unknown): void {
    try {
      this.server?.to(sala).emit(evento, dados);
    } catch (erro) {
      this.logger.warn(`Falha ao emitir ${evento} para sala ${sala}: ${erro instanceof Error ? erro.message : 'erro'}`);
    }
  }

  constructor(
    private readonly chat: ChatService,
    private readonly tickets: TicketsService,
    private readonly presenca: PresencaService,
    private readonly conversasService: ConversasService,
  ) {}

  onModuleInit(): void {
    this.assinaturas = [
      this.chat.novasMensagens$.subscribe(async (m: MensagemPublica) => {
        this.server?.to(salaDaConversa(m.solicitacaoId)).emit('mensagem:nova', m);
        try {
          const tipoAnexo = m.anexos?.length
            ? m.anexos.some((a) => a.tipo === 'IMAGEM')
              ? 'IMAGEM'
              : 'PDF'
            : undefined;
          const dados = await this.conversasService.obterDadosAtualizacao(
            m.solicitacaoId,
            m.autor,
            m.texto,
            m.ocultada,
            tipoAnexo,
          );
          if (dados) {
            this.server?.to(salaDaConversa(m.solicitacaoId)).emit('conversa:atualizada', {
              solicitacaoId: m.solicitacaoId,
              previa: dados.previa,
              naoLidas: dados.naoLidasDestinatario,
            });
            this.server?.to(`usuario:${dados.destinatarioId}`).emit('conversa:atualizada', {
              solicitacaoId: m.solicitacaoId,
              previa: dados.previa,
              naoLidas: dados.naoLidasDestinatario,
            });
            this.server?.to(`usuario:${dados.autorId}`).emit('conversa:atualizada', {
              solicitacaoId: m.solicitacaoId,
              previa: dados.previa,
              naoLidas: 0,
            });
          }
        } catch (erro) {
          this.logger.warn(`Falha ao emitir conversa:atualizada: ${erro instanceof Error ? erro.message : 'erro'}`);
        }
      }),
      this.chat.leituras$.subscribe((l) => this.server?.to(salaDaConversa(l.solicitacaoId)).emit('mensagem:lidas', l)),
    ];
  }

  onModuleDestroy(): void {
    this.assinaturas.forEach((a) => a.unsubscribe());
  }

  afterInit(server: Server): void {
    server.use(async (socket, next) => {
      try {
        const ticket = (socket.handshake.auth as { ticket?: unknown } | undefined)?.ticket;
        const usuario = typeof ticket === 'string' ? await this.tickets.consumir(ticket) : null;
        if (!usuario) return next(new Error('Não autorizado'));
        socket.data = { usuario, salas: new Set<string>() } satisfies DadosSocket;
        void socket.join(`usuario:${usuario.id}`);
        next();
      } catch (erro) {
        this.logger.warn(`Falha ao autenticar socket: ${erro instanceof Error ? erro.message : 'erro'}`);
        next(new Error('Não autorizado'));
      }
    });
  }

  handleDisconnect(socket: SocketChat): void {
    for (const sala of socket.data?.salas ?? []) this.presenca.sair(sala, socket.data.usuario.id);
  }

  /** Derruba a conexão se a sessão caiu (senha trocada, conta bloqueada) depois do handshake. */
  private async sessaoAtiva(socket: SocketChat): Promise<boolean> {
    if (await this.tickets.sessaoValida(socket.data.usuario)) return true;
    socket.disconnect(true);
    return false;
  }

  @SubscribeMessage('conversa:entrar')
  async entrar(@ConnectedSocket() socket: SocketChat, @MessageBody() corpo: unknown) {
    if (!(await this.sessaoAtiva(socket))) return ERRO_GENERICO;
    const id = idDe(corpo);
    if (!id) return ERRO_GENERICO;
    const sala = salaDaConversa(id);
    if (socket.data.salas.has(sala)) return { ok: true };
    if (socket.data.salas.size >= MAX_SALAS_POR_SOCKET) return ERRO_GENERICO;
    const acesso = await this.chat.obterAcesso(socket.data.usuario.id, id);
    if (!acesso) return ERRO_GENERICO;
    await socket.join(sala);
    socket.data.salas.add(sala);
    this.presenca.entrar(sala, socket.data.usuario.id);
    return { ok: true, podeEscrever: acesso.podeEscrever };
  }

  @SubscribeMessage('conversa:sair')
  async sair(@ConnectedSocket() socket: SocketChat, @MessageBody() corpo: unknown) {
    const id = idDe(corpo);
    if (!id) return ERRO_GENERICO;
    const sala = salaDaConversa(id);
    if (socket.data.salas.delete(sala)) {
      await socket.leave(sala);
      this.presenca.sair(sala, socket.data.usuario.id);
    }
    return { ok: true };
  }

  @SubscribeMessage('mensagem:enviar')
  async enviar(@ConnectedSocket() socket: SocketChat, @MessageBody() corpo: unknown) {
    if (!(await this.sessaoAtiva(socket))) return ERRO_GENERICO;
    const id = idDe(corpo);
    const texto = (corpo as { texto?: unknown } | null)?.texto;
    if (!id || typeof texto !== 'string') return ERRO_GENERICO;
    try {
      const mensagem = await this.chat.enviar(socket.data.usuario.id, id, texto);
      return { ok: true, mensagem };
    } catch (erro) {
      const status = (erro as { getStatus?: () => number }).getStatus?.();
      if (status === 429) return { ok: false, erro: 'Muitas mensagens em pouco tempo. Aguarde um instante.' };
      if (status === 409) return { ok: false, erro: 'Esta conversa está encerrada: o evento foi cancelado.' };
      return ERRO_GENERICO;
    }
  }

  @SubscribeMessage('conversa:lidas')
  async lidas(@ConnectedSocket() socket: SocketChat, @MessageBody() corpo: unknown) {
    if (!(await this.sessaoAtiva(socket))) return ERRO_GENERICO;
    const id = idDe(corpo);
    if (!id) return ERRO_GENERICO;
    try {
      await this.chat.marcarLidas(socket.data.usuario.id, id);
      return { ok: true };
    } catch {
      return ERRO_GENERICO;
    }
  }
}
