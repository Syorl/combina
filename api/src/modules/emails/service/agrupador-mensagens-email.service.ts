import { Injectable, Logger, Optional } from '@nestjs/common';
import { TipoNotificacao } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { MailService } from '../../../shared/mail/mail.service';
import { EmailsResumoRepository } from '../repository/emails-resumo.repository';
import { EmailsService } from './emails.service';
import { PresencaService, salaDaConversa } from '../../chat/service/presenca.service';

export const INTERVALO_AGRUPAMENTO_MS = 15 * 60 * 1000; // 15 minutos

export interface ResultadoProcessamentoEmailMensagem {
  enviado: boolean;
  motivo?: 'silenciada' | 'preferencia_desativada' | 'usuario_online' | 'intervalo_15min' | 'sem_mensagens' | 'sem_email';
  totalMensagens?: number;
}

@Injectable()
export class AgrupadorMensagensEmailService {
  private readonly logger = new Logger(AgrupadorMensagensEmailService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emailsResumoRepo: EmailsResumoRepository,
    private readonly emailsService: EmailsService,
    private readonly mail: MailService,
    @Optional() private readonly presenca?: PresencaService,
  ) {}

  /**
   * Processa uma nova mensagem recebida na conversa para decidir se dispara o e-mail de resumo agrupado.
   * Respeita:
   * 1. Conversa silenciada (nunca envia)
   * 2. Preferências de notificação por e-mail do usuário
   * 3. Presença em tempo real (não envia se conectado na sala)
   * 4. Limite de no máximo 1 e-mail a cada 15 minutos por conversa
   */
  async processarNovaMensagem(
    solicitacaoId: string,
    autorId: string,
    agora = new Date(),
  ): Promise<ResultadoProcessamentoEmailMensagem> {
    // 1. Identifica a solicitação, participantes e evento
    const solicitacao = await this.prisma.solicitacao.findUnique({
      where: { id: solicitacaoId },
      include: {
        evento: {
          select: {
            id: true,
            nome: true,
            organizadorId: true,
            organizador: { select: { id: true, nome: true, email: true } },
          },
        },
        perfilFornecedor: {
          select: {
            id: true,
            nomeComercial: true,
            usuarioId: true,
            usuario: { select: { id: true, nome: true, email: true } },
          },
        },
      },
    });

    if (!solicitacao) {
      return { enviado: false, motivo: 'sem_mensagens' };
    }

    const ehOrganizador = autorId === solicitacao.evento.organizadorId;
    const destinatario = ehOrganizador
      ? solicitacao.perfilFornecedor.usuario
      : solicitacao.evento.organizador;
    const destinatarioId = destinatario.id;
    const papelDestinatario = ehOrganizador ? 'FORNECEDOR' : 'ORGANIZADOR';
    const remetenteNome = ehOrganizador
      ? solicitacao.evento.organizador.nome
      : solicitacao.perfilFornecedor.nomeComercial;

    if (!destinatario.email) {
      return { enviado: false, motivo: 'sem_email' };
    }

    // 2. Respeita conversa silenciada
    const silenciada = await this.prisma.conversaSilenciada.findUnique({
      where: {
        usuarioId_solicitacaoId: {
          usuarioId: destinatarioId,
          solicitacaoId,
        },
      },
    });

    if (silenciada) {
      return { enviado: false, motivo: 'silenciada' };
    }

    // 3. Respeita preferências de notificação (canal e-mail)
    const preferencia = await this.prisma.preferenciaNotificacao.findUnique({
      where: {
        usuarioId_tipo: {
          usuarioId: destinatarioId,
          tipo: TipoNotificacao.MENSAGEM_RECEBIDA,
        },
      },
    });

    // MENSAGEM_RECEBIDA não é crítica; só envia se houver preferência explícita ativa
    const deveEnviarEmail = preferencia ? preferencia.email : false;
    if (!deveEnviarEmail) {
      return { enviado: false, motivo: 'preferencia_desativada' };
    }

    // 4. Presença em tempo real no socket (se estiver aberto na conversa, não incomoda)
    if (this.presenca?.estaConectado(salaDaConversa(solicitacaoId), destinatarioId)) {
      return { enviado: false, motivo: 'usuario_online' };
    }

    // 5. Limite de intervalo: no máximo 1 a cada 15 minutos por conversa
    const controle = await this.emailsResumoRepo.buscar(solicitacaoId, destinatarioId);
    if (controle?.ultimoEnvioEm) {
      const tempoDecorrido = agora.getTime() - controle.ultimoEnvioEm.getTime();
      if (tempoDecorrido < INTERVALO_AGRUPAMENTO_MS) {
        return { enviado: false, motivo: 'intervalo_15min' };
      }
    }

    // 6. Busca as mensagens não lidas recebidas pela outra parte
    const mensagensNaoLidas = await this.prisma.mensagem.findMany({
      where: {
        solicitacaoId,
        autorId: { not: destinatarioId },
        lidaEm: null,
        ocultadaEm: null,
      },
      orderBy: { criadoEm: 'asc' },
    });

    if (mensagensNaoLidas.length === 0) {
      return { enviado: false, motivo: 'sem_mensagens' };
    }

    // Pega as últimas 5 para o resumo
    const ultimasMensagens = mensagensNaoLidas.slice(-5).map((m) => ({
      autorNome: remetenteNome,
      texto: m.texto,
      criadoEm: m.criadoEm,
    }));

    // 7. Renderiza e envia o e-mail de resumo agrupado
    const renderizado = this.emailsService.renderizarModelo('nova-mensagem', {
      destinatarioNome: destinatario.nome,
      remetenteNome,
      eventoNome: solicitacao.evento.nome,
      solicitacaoId,
      papelDestinatario,
      mensagens: ultimasMensagens,
      totalMensagens: mensagensNaoLidas.length,
      siteUrl: this.emailsService.obterSiteUrl(),
    });

    try {
      await this.mail.enviar({
        para: destinatario.email,
        assunto: renderizado.assunto,
        texto: renderizado.texto,
        html: renderizado.html,
      });

      // 8. Registra o timestamp do envio
      await this.emailsResumoRepo.salvarEnvio(solicitacaoId, destinatarioId, agora);

      return {
        enviado: true,
        totalMensagens: mensagensNaoLidas.length,
      };
    } catch (erro) {
      this.logger.error(
        `Falha ao enviar e-mail de resumo de mensagens para ${destinatario.email}: ${erro}`,
      );
      return { enviado: false };
    }
  }
}
