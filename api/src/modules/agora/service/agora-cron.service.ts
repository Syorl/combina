import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { StatusPedidoAgora } from '../../../generated/prisma/client';
import { AgoraRepository } from '../repository/agora.repository';
import { AgoraEventosService } from './agora-eventos.service';

@Injectable()
export class AgoraCronService {
  private readonly logger = new Logger(AgoraCronService.name);

  constructor(
    private readonly repo: AgoraRepository,
    private readonly eventos: AgoraEventosService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async verificarPedidosExpirados(): Promise<void> {
    try {
      const agora = new Date();
      const expirados = await this.repo.buscarPedidosExpirados(agora);

      for (const pedido of expirados) {
        try {
          const atualizado = await this.repo.expirarPedido(pedido.id);

          this.eventos.emitirPedidoAtualizado({
            pedidoId: atualizado.id,
            status: StatusPedidoAgora.EXPIRADO,
            clienteId: atualizado.clienteId,
            fornecedorUsuarioId: pedido.perfilFornecedor.usuarioId,
            total: atualizado.total.toFixed(2),
          });

          await this.eventos.notificarAtualizacaoPedido(
            atualizado.clienteId,
            'Pedido expirado',
            'Seu pedido no Combina Agora expirou porque o fornecedor não respondeu em 10 minutos.',
            atualizado.id,
          );

          await this.eventos.notificarAtualizacaoPedido(
            pedido.perfilFornecedor.usuarioId,
            'Pedido expirado por tempo limite',
            'Um pedido expirou porque o tempo limite de resposta de 10 minutos foi atingido.',
            atualizado.id,
            '/fornecedor/agora/pedidos',
          );
        } catch (erroPedido) {
          this.logger.warn(
            `Falha ao expirar pedido ${pedido.id}: ${erroPedido instanceof Error ? erroPedido.message : 'erro'}`,
          );
        }
      }
    } catch (erro) {
      this.logger.error(
        `Erro no cron de verificação de pedidos expirados: ${erro instanceof Error ? erro.message : 'erro'}`,
      );
    }
  }
}
