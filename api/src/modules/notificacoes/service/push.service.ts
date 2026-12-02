import { BadRequestException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import webpush from 'web-push';
import type { InscricaoPush, TipoNotificacao } from '../../../generated/prisma/client';
import type { CriarInscricaoPushDto } from '../dto/criar-inscricao-push.dto';
import { InscricoesPushRepository } from '../repository/inscricoes-push.repository';

export interface PushConteudo {
  titulo: string;
  mensagem: string;
  link: string;
  /** Também vira a `tag` da notificação no aparelho (a mesma tag substitui a anterior). */
  tipo: TipoNotificacao | string;
}

@Injectable()
export class PushService implements OnModuleInit {
  private readonly logger = new Logger(PushService.name);
  private chavePublica: string | null = null;
  private chavePrivada: string | null = null;
  private assunto: string | null = null;
  private configurado = false;

  constructor(
    private readonly inscricoesRepo: InscricoesPushRepository,
    private readonly config: ConfigService,
  ) {}

  onModuleInit(): void {
    this.carregarConfiguracao();
  }

  carregarConfiguracao(): void {
    this.chavePublica = this.config.get<string>('VAPID_PUBLICA') || process.env.VAPID_PUBLICA || null;
    this.chavePrivada = this.config.get<string>('VAPID_PRIVADA') || process.env.VAPID_PRIVADA || null;
    this.assunto = this.config.get<string>('VAPID_ASSUNTO') || process.env.VAPID_ASSUNTO || null;

    if (this.chavePublica && this.chavePrivada && this.assunto) {
      try {
        webpush.setVapidDetails(this.assunto, this.chavePublica, this.chavePrivada);
        this.configurado = true;
        this.logger.log('Web Push configurado com sucesso com chaves VAPID.');
      } catch (erro) {
        this.configurado = false;
        this.logger.warn(`Falha ao configurar VAPID para Web Push: ${erro}`);
      }
    } else {
      this.configurado = false;
      this.logger.log('Web Push desligado (chaves VAPID não configuradas).');
    }
  }

  estaConfigurado(): boolean {
    return this.configurado;
  }

  obterChavePublica(): string | null {
    return this.chavePublica;
  }

  async inscrever(usuarioId: string, dto: CriarInscricaoPushDto): Promise<InscricaoPush> {
    const p256dh = dto.keys?.p256dh || dto.p256dh;
    const auth = dto.keys?.auth || dto.auth;

    if (!p256dh || !auth) {
      throw new BadRequestException('Chaves p256dh e auth são obrigatórias.');
    }

    const userAgentCurto = dto.userAgent ? dto.userAgent.slice(0, 120) : null;

    return this.inscricoesRepo.salvar({
      usuarioId,
      endpoint: dto.endpoint,
      p256dh,
      auth,
      userAgent: userAgentCurto,
    });
  }

  async removerInscricao(usuarioId: string, endpoint?: string): Promise<number> {
    if (endpoint) {
      return this.inscricoesRepo.removerPorEndpoint(endpoint, usuarioId);
    }
    return this.inscricoesRepo.removerPorUsuario(usuarioId);
  }

  async enviarParaUsuario(usuarioId: string, conteudo: PushConteudo): Promise<void> {
    if (!this.estaConfigurado()) {
      return;
    }

    const inscricoes = await this.inscricoesRepo.listarPorUsuario(usuarioId);
    if (inscricoes.length === 0) {
      return;
    }

    const payload = JSON.stringify({
      titulo: conteudo.titulo,
      mensagem: conteudo.mensagem,
      link: conteudo.link,
      url: conteudo.link,
      tipo: conteudo.tipo,
    });

    for (const inscricao of inscricoes) {
      const pushSubscription: webpush.PushSubscription = {
        endpoint: inscricao.endpoint,
        keys: {
          p256dh: inscricao.p256dh,
          auth: inscricao.auth,
        },
      };

      try {
        await this.enviarNotificacao(pushSubscription, payload);
      } catch (erro: any) {
        const status = erro?.statusCode || erro?.code || erro?.status;
        if (status === 404 || status === 410) {
          this.logger.log(
            `Inscrição push expirada/inválida (${status}). Removendo endpoint: ${inscricao.endpoint}`,
          );
          await this.inscricoesRepo.removerPorEndpoint(inscricao.endpoint);
        } else {
          this.logger.warn(
            `Falha ao enviar push para endpoint ${inscricao.endpoint}: ${erro?.message || erro}`,
          );
        }
      }
    }
  }

  async enviarNotificacao(
    subscription: webpush.PushSubscription,
    payload: string,
  ): Promise<webpush.SendResult> {
    return webpush.sendNotification(subscription, payload);
  }
}
