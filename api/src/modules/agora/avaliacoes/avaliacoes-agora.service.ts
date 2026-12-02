import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  PerfilUsuario,
  StatusPedidoAgora,
  TipoNotificacao,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { AvaliarPedidoAgoraDto } from './dto/avaliar-pedido-agora.dto';
import { validarEtiquetas } from './utils/etiquetas-avaliacao';

@Injectable()
export class AvaliacoesAgoraService {
  private readonly logger = new Logger(AvaliacoesAgoraService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificacoes?: NotificacoesService,
  ) {}

  /**
   * Avaliação de 10 segundos para pedidos do Combina Agora concluídos.
   * Duplo-cego: revela apenas quando os dois avaliarem ou após 72 horas.
   */
  async avaliarPedido(usuarioId: string, pedidoId: string, dto: AvaliarPedidoAgoraDto) {
    const pedido = await this.prisma.pedidoAgora.findUnique({
      where: { id: pedidoId },
      include: {
        cliente: { select: { id: true, nome: true } },
        perfilFornecedor: { select: { id: true, usuarioId: true, nomeComercial: true } },
      },
    });

    if (!pedido) {
      throw new NotFoundException('Pedido não encontrado.');
    }

    // Checa pertencimento antes do status para não vazar existência nem estado do pedido a terceiros.
    let autorPapel: PerfilUsuario;
    let destinatarioUsuarioId: string;

    if (pedido.clienteId === usuarioId) {
      autorPapel = PerfilUsuario.ORGANIZADOR;
      destinatarioUsuarioId = pedido.perfilFornecedor.usuarioId;
    } else if (pedido.perfilFornecedor.usuarioId === usuarioId) {
      autorPapel = PerfilUsuario.FORNECEDOR;
      destinatarioUsuarioId = pedido.clienteId;
    } else {
      throw new NotFoundException('Pedido não encontrado.');
    }

    if (pedido.status !== StatusPedidoAgora.CONCLUIDO) {
      throw new BadRequestException('Apenas pedidos concluídos podem ser avaliados.');
    }

    // Validação das etiquetas fixas de acordo com o papel
    const validacao = validarEtiquetas(autorPapel, dto.etiquetas);
    if (!validacao.valido) {
      throw new BadRequestException(validacao.motivo);
    }

    // Verifica se este autor já avaliou este pedido
    const existente = await this.prisma.avaliacaoAgora.findUnique({
      where: {
        pedidoId_autorId: {
          pedidoId,
          autorId: usuarioId,
        },
      },
    });

    if (existente) {
      throw new ConflictException('Você já avaliou este pedido.');
    }

    // Busca se a outra parte já avaliou
    const avaliacaoDaOutraParte = await this.prisma.avaliacaoAgora.findFirst({
      where: {
        pedidoId,
        autorId: { not: usuarioId },
      },
    });

    const agora = new Date();
    const ambasAvaliaram = Boolean(avaliacaoDaOutraParte);

    const resultado = await this.prisma.$transaction(async (tx) => {
      // Se a outra parte já avaliou, ambas tornam-se reveladas agora
      if (ambasAvaliaram && avaliacaoDaOutraParte) {
        await tx.avaliacaoAgora.update({
          where: { id: avaliacaoDaOutraParte.id },
          data: {
            revelada: true,
            reveladaEm: agora,
          },
        });
      }

      const nova = await tx.avaliacaoAgora.create({
        data: {
          pedidoId,
          autorId: usuarioId,
          autorPapel,
          nota: dto.nota,
          etiquetas: dto.etiquetas,
          comentario: dto.comentario?.trim() || null,
          revelada: ambasAvaliaram,
          reveladaEm: ambasAvaliaram ? agora : null,
        },
      });

      return { nova, revelada: ambasAvaliaram };
    });

    // Notificações in-app
    if (this.notificacoes) {
      try {
        if (resultado.revelada) {
          // Ambas foram reveladas!
          await this.notificacoes.notificar({
            usuarioId: pedido.clienteId,
            tipo: TipoNotificacao.AVALIACOES_REVELADAS,
            titulo: 'Avaliações do pedido reveladas!',
            mensagem: `As avaliações do pedido #${pedido.id.slice(0, 8)} foram reveladas.`,
            link: `/agora/pedidos/${pedido.id}`,
          });

          await this.notificacoes.notificar({
            usuarioId: pedido.perfilFornecedor.usuarioId,
            tipo: TipoNotificacao.AVALIACOES_REVELADAS,
            titulo: 'Avaliações do pedido reveladas!',
            mensagem: `As avaliações do pedido #${pedido.id.slice(0, 8)} foram reveladas.`,
            link: `/fornecedor/agora/pedidos`,
          });
        } else {
          // Primeira avaliação: avisa a outra parte que ela foi avaliada (sem exibir nota)
          await this.notificacoes.notificar({
            usuarioId: destinatarioUsuarioId,
            tipo: TipoNotificacao.AGORA_PEDIDO_ATUALIZADO,
            titulo: 'Você recebeu uma avaliação!',
            mensagem: 'Avalie também para revelar as notas e etiquetas de ambos.',
            link:
              autorPapel === PerfilUsuario.ORGANIZADOR
                ? `/fornecedor/agora/pedidos`
                : `/agora/pedidos/${pedido.id}`,
          });
        }
      } catch (err) {
        this.logger.warn(`Falha ao notificar avaliação do pedido ${pedido.id}: ${err instanceof Error ? err.message : 'erro'}`);
      }
    }

    return {
      sucesso: true,
      mensagem: resultado.revelada
        ? 'Avaliação enviada e revelada!'
        : 'Avaliação enviada com sucesso! Ela será revelada assim que a outra parte avaliar ou após 72 horas.',
      revelada: resultado.revelada,
    };
  }

  /**
   * Cron a cada 1 hora para revelar avaliações com mais de 72 horas.
   */
  @Cron(CronExpression.EVERY_HOUR)
  async revelarAvaliacoesApos72Horas() {
    const agora = new Date();
    const limite72hAtras = new Date(agora.getTime() - 72 * 60 * 60 * 1000);

    try {
      const ocultasExpiradas = await this.prisma.avaliacaoAgora.findMany({
        where: {
          revelada: false,
          criadoEm: { lte: limite72hAtras },
        },
        select: { id: true, pedidoId: true, autorId: true },
      });

      if (ocultasExpiradas.length === 0) return;

      const ids = ocultasExpiradas.map((a) => a.id);
      await this.prisma.avaliacaoAgora.updateMany({
        where: { id: { in: ids } },
        data: {
          revelada: true,
          reveladaEm: agora,
        },
      });

      this.logger.log(`Reveladas ${ids.length} avaliações do Agora após 72 horas.`);
    } catch (err) {
      this.logger.warn(`Erro no cron de revelação de avaliações: ${err instanceof Error ? err.message : 'erro'}`);
    }
  }
}
