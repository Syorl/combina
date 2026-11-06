import { Injectable, Logger, Optional } from '@nestjs/common';
import { TipoNotificacao } from '../../../generated/prisma/client';
import { ChatGateway } from '../../chat/gateway/chat.gateway';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';

export interface EventoPedidoAgora {
  pedidoId: string;
  status: string;
  clienteId: string;
  fornecedorUsuarioId: string;
  total: string;
  expiraEm?: string | null;
  dadosExtras?: Record<string, unknown>;
}

@Injectable()
export class AgoraEventosService {
  private readonly logger = new Logger(AgoraEventosService.name);

  constructor(
    private readonly notificacoesService: NotificacoesService,
    @Optional() private readonly chatGateway?: ChatGateway,
  ) {}

  emitirPedidoAtualizado(evento: EventoPedidoAgora): void {
    if (this.chatGateway) {
      this.chatGateway.emitirParaUsuario(evento.clienteId, 'agora:pedido', evento);
      this.chatGateway.emitirParaUsuario(evento.fornecedorUsuarioId, 'agora:pedido', evento);
    }
  }

  async notificarNovoPedido(
    fornecedorUsuarioId: string,
    pedidoId: string,
    totalFormatado: string,
  ): Promise<void> {
    try {
      await this.notificacoesService.notificar({
        usuarioId: fornecedorUsuarioId,
        tipo: TipoNotificacao.AGORA_PEDIDO_RECEBIDO,
        titulo: 'Novo pedido no Combina Agora!',
        mensagem: `Você recebeu um novo pedido de R$ ${totalFormatado}. Responda em até 10 minutos.`,
        link: `/fornecedor/agora/pedidos`,
      });
    } catch (erro) {
      this.logger.warn(`Falha ao notificar fornecedor de novo pedido: ${erro instanceof Error ? erro.message : 'erro'}`);
    }
  }

  async notificarAtualizacaoPedido(
    destinatarioUsuarioId: string,
    titulo: string,
    mensagem: string,
    pedidoId: string,
    link = `/agora/pedidos/${pedidoId}`,
  ): Promise<void> {
    try {
      await this.notificacoesService.notificar({
        usuarioId: destinatarioUsuarioId,
        tipo: TipoNotificacao.AGORA_PEDIDO_ATUALIZADO,
        titulo,
        mensagem,
        link,
      });
    } catch (erro) {
      this.logger.warn(`Falha ao notificar atualização de pedido: ${erro instanceof Error ? erro.message : 'erro'}`);
    }
  }
}
