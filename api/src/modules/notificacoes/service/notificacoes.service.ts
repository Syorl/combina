import { Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import {
  Prisma,
  TipoNotificacao,
  type Notificacao,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { MailService } from '../../../shared/mail/mail.service';
import { EmailsService } from '../../emails/service/emails.service';
import type { RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import type { FiltroNotificacoesDto } from '../dto/filtro-notificacoes.dto';
import {
  NotificacoesRepository,
  type NotificacaoProjetada,
} from '../repository/notificacoes.repository';
import {
  TIPOS_CRITICOS_EMAIL,
  TIPOS_SEGURANCA_OBRIGATORIOS,
} from '../../conta/service/conta.service';
import { PushService } from './push.service';

export interface CriarNotificacaoParams {
  usuarioId: string;
  tipo: TipoNotificacao;
  titulo: string;
  mensagem: string;
  link: string;
}

export interface ContagemNotificacoesResposta {
  naoLidas: number;
}

@Injectable()
export class NotificacoesService {
  private readonly logger = new Logger(NotificacoesService.name);

  constructor(
    private readonly notificacoesRepo: NotificacoesRepository,
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    @Optional() private readonly pushService?: PushService,
    @Optional() private readonly emailsService?: EmailsService,
  ) {}

  async notificar(
    params: CriarNotificacaoParams,
    tx?: Prisma.TransactionClient,
  ): Promise<Notificacao | null> {
    const prismaClient = (tx && 'preferenciaNotificacao' in tx) ? tx : this.prisma;
    const ehSeguranca = TIPOS_SEGURANCA_OBRIGATORIOS.has(params.tipo);

    let deveEnviarPlataforma = true;
    let deveEnviarEmail = false;
    let deveEnviarPush = true;

    if (ehSeguranca) {
      deveEnviarPlataforma = true;
      deveEnviarEmail = true;
      deveEnviarPush = true;
    } else {
      const preferencia = await prismaClient.preferenciaNotificacao.findUnique({
        where: {
          usuarioId_tipo: {
            usuarioId: params.usuarioId,
            tipo: params.tipo,
          },
        },
      });

      if (preferencia) {
        deveEnviarPlataforma = preferencia.plataforma;
        deveEnviarEmail = preferencia.email;
        deveEnviarPush = preferencia.push;
      } else {
        deveEnviarPlataforma = true;
        deveEnviarEmail = TIPOS_CRITICOS_EMAIL.has(params.tipo);
        deveEnviarPush = true;
      }
    }

    let notificacaoCriada: Notificacao | null = null;
    if (deveEnviarPlataforma) {
      notificacaoCriada = await this.notificacoesRepo.criar(
        {
          usuarioId: params.usuarioId,
          tipo: params.tipo,
          titulo: params.titulo,
          mensagem: params.mensagem,
          link: params.link,
        },
        tx,
      );
    }

    if (deveEnviarEmail) {
      try {
        const usuario = await prismaClient.usuario.findUnique({
          where: { id: params.usuarioId },
          select: { email: true, nome: true },
        });

        if (usuario?.email) {
          if (this.emailsService) {
            await this.dispararEmailModelo(usuario, params);
          } else {
            await this.mail.enviar({
              para: usuario.email,
              assunto: params.titulo,
              texto: `${params.mensagem}\n\nAcesse: ${params.link}`,
            });
          }
        }
      } catch (erro) {
        this.logger.error(
          `Falha ao enviar e-mail de notificação para usuarioId=${params.usuarioId}: ${erro}`,
        );
      }
    }

    if (deveEnviarPush && this.pushService) {
      try {
        await this.pushService.enviarParaUsuario(params.usuarioId, {
          titulo: params.titulo,
          mensagem: params.mensagem,
          link: params.link,
          tipo: params.tipo,
        });
      } catch (erro) {
        this.logger.error(
          `Falha ao enviar push de notificação para usuarioId=${params.usuarioId}: ${erro}`,
        );
      }
    }

    return notificacaoCriada;
  }

  async listar(
    usuarioId: string,
    filtro: FiltroNotificacoesDto,
  ): Promise<RespostaPaginada<NotificacaoProjetada>> {
    const pagina = filtro.pagina ?? 1;
    const porPagina = filtro.porPagina ?? 10;
    const skip = (pagina - 1) * porPagina;

    const [dados, total] = await Promise.all([
      this.notificacoesRepo.listar(usuarioId, filtro.naoLidas, skip, porPagina),
      this.notificacoesRepo.contar(usuarioId, filtro.naoLidas),
    ]);

    return {
      dados,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }

  temNaoLida(usuarioId: string, tipo: TipoNotificacao, link: string): Promise<boolean> {
    return this.notificacoesRepo.existeNaoLida(usuarioId, tipo, link);
  }

  async obterContagem(usuarioId: string): Promise<ContagemNotificacoesResposta> {
    const naoLidas = await this.notificacoesRepo.contarNaoLidas(usuarioId);
    return { naoLidas };
  }

  async marcarComoLida(usuarioId: string, id: string): Promise<void> {
    const notificacao = await this.notificacoesRepo.buscarPorId(id);
    if (!notificacao || notificacao.usuarioId !== usuarioId) {
      throw new NotFoundException('Notificação não encontrada');
    }

    if (notificacao.lidaEm !== null) {
      return;
    }

    await this.notificacoesRepo.marcarComoLida(id);
  }

  async marcarTodasComoLidas(usuarioId: string): Promise<void> {
    await this.notificacoesRepo.marcarTodasComoLidas(usuarioId);
  }

  private async dispararEmailModelo(
    usuario: { email: string; nome?: string | null },
    params: CriarNotificacaoParams,
  ): Promise<void> {
    if (!this.emailsService) return;

    // Mensagens de chat não são enviadas individualmente por aqui; o Agrupador cuida do resumo
    if (params.tipo === TipoNotificacao.MENSAGEM_RECEBIDA) {
      return;
    }

    if (params.tipo === TipoNotificacao.COMUNICADO) {
      await this.emailsService.enviarEmailModelo(usuario.email, 'comunicado-admin', {
        destinatarioNome: usuario.nome ?? undefined,
        titulo: params.titulo,
        mensagem: params.mensagem,
        link: params.link,
      });
      return;
    }

    // Para as demais notificações da plataforma, renderiza com o layout padrão do Combina
    await this.emailsService.enviarEmailModelo(usuario.email, 'notificacao-generica', {
      destinatarioNome: usuario.nome ?? undefined,
      titulo: params.titulo,
      mensagem: params.mensagem,
      link: params.link,
    });
  }
}
