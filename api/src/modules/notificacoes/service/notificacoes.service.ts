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
import { JANELA_AGRUPAMENTO_MS, dentroDoPeriodo, tituloAgrupado } from '../util/nao-perturbe.util';

export interface CriarNotificacaoParams {
  usuarioId: string;
  tipo: TipoNotificacao;
  titulo: string;
  mensagem: string;
  link: string;
  /** Evento a que se refere: notificações do mesmo tipo e evento em 10 min viram uma só. */
  eventoId?: string;
}

type PrismaClienteNotificacao = PrismaService | Prisma.TransactionClient;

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

    const agora = new Date();
    // Não perturbe: push e e-mail esperam o fim do período (vão no resumo). Segurança e pedido do Agora
    // para o fornecedor que está aberto agora passam direto.
    const segurar =
      !ehSeguranca &&
      (deveEnviarPush || deveEnviarEmail) &&
      (await this.emNaoPerturbe(prismaClient, params.usuarioId, agora)) &&
      !(params.tipo === TipoNotificacao.AGORA_PEDIDO_RECEBIDO && (await this.fornecedorAbertoAgora(prismaClient, params.usuarioId, agora)));

    let notificacaoCriada: Notificacao | null = null;
    let agrupada = false;
    if (deveEnviarPlataforma) {
      const existente = ehSeguranca ? null : await this.buscarParaAgrupar(prismaClient, params, agora);
      if (existente) {
        const n = existente.agrupadas + 1;
        const eventoNome = params.eventoId
          ? (await prismaClient.evento.findUnique({ where: { id: params.eventoId }, select: { nome: true } }))?.nome
          : null;
        notificacaoCriada = await prismaClient.notificacao.update({
          where: { id: existente.id },
          data: {
            agrupadas: n,
            titulo: tituloAgrupado(params.tipo, n, eventoNome?.slice(0, 80)),
            mensagem: params.mensagem.slice(0, 500),
            link: params.link,
            criadoEm: agora,
            ...(segurar && { adiadoPush: existente.adiadoPush || deveEnviarPush, adiadoEmail: existente.adiadoEmail || deveEnviarEmail }),
          },
        });
        agrupada = true;
      } else {
        notificacaoCriada = await this.notificacoesRepo.criar(
          {
            usuarioId: params.usuarioId,
            tipo: params.tipo,
            titulo: params.titulo,
            mensagem: params.mensagem,
            link: params.link,
            ...(params.eventoId && { eventoId: params.eventoId }),
            ...(segurar && { adiadoPush: deveEnviarPush, adiadoEmail: deveEnviarEmail }),
          },
          tx,
        );
      }
    }

    if (segurar) return notificacaoCriada;

    // Agrupada: o e-mail já saiu na primeira; o push substitui o anterior (mesma tag).
    if (deveEnviarEmail && !agrupada) {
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
              texto: `${params.mensagem}

Acesse: ${params.link}`,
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
          titulo: agrupada && notificacaoCriada ? notificacaoCriada.titulo : params.titulo,
          mensagem: params.mensagem,
          link: params.link,
          tipo: params.eventoId ? `${params.tipo}:${params.eventoId}` : params.tipo,
        });
      } catch (erro) {
        this.logger.error(
          `Falha ao enviar push de notificação para usuarioId=${params.usuarioId}: ${erro}`,
        );
      }
    }

    return notificacaoCriada;
  }

  /** Notificação não lida do mesmo tipo e evento (ou link, sem evento) criada nos últimos 10 minutos. */
  private buscarParaAgrupar(client: PrismaClienteNotificacao, params: CriarNotificacaoParams, agora: Date) {
    return client.notificacao.findFirst({
      where: {
        usuarioId: params.usuarioId,
        tipo: params.tipo,
        lidaEm: null,
        criadoEm: { gte: new Date(agora.getTime() - JANELA_AGRUPAMENTO_MS) },
        ...(params.eventoId ? { eventoId: params.eventoId } : { link: params.link, eventoId: null }),
      },
      orderBy: { criadoEm: 'desc' },
      select: { id: true, agrupadas: true, adiadoPush: true, adiadoEmail: true },
    });
  }

  private async emNaoPerturbe(client: PrismaClienteNotificacao, usuarioId: string, agora: Date): Promise<boolean> {
    const pref = await client.preferenciaNaoPerturbe.findUnique({ where: { usuarioId } });
    return Boolean(pref?.ativo && dentroDoPeriodo(pref.inicio, pref.fim, agora));
  }

  /** O fornecedor escolheu estar aberto no Agora agora: pedido novo chega mesmo no não perturbe. */
  private async fornecedorAbertoAgora(client: PrismaClienteNotificacao, usuarioId: string, agora: Date): Promise<boolean> {
    const perfil = await client.perfilFornecedor.findUnique({
      where: { usuarioId },
      select: { disponibilidadeAgora: { select: { aberto: true, abertoAte: true } } },
    });
    const d = perfil?.disponibilidadeAgora;
    return Boolean(d?.aberto && (!d.abertoAte || d.abertoAte > agora));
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
