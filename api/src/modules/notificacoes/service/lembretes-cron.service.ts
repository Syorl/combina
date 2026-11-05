import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  PapelAvaliacao,
  StatusContratacao,
  StatusEvento,
  TipoNotificacao,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { NotificacoesService } from './notificacoes.service';

@Injectable()
export class LembretesCronService {
  private readonly logger = new Logger(LembretesCronService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificacoes: NotificacoesService,
  ) {}

  private async registrarLembreteSeNaoEnviado(chave: string): Promise<boolean> {
    try {
      await this.prisma.lembreteEnviado.create({
        data: { chave },
      });
      return true;
    } catch {
      // Já enviado anteriormente (chave única violada)
      return false;
    }
  }

  private async registrarExecucaoRotina(nomeRotina: string, fn: () => Promise<number>): Promise<number> {
    const inicio = Date.now();
    const iniciadoEm = new Date();
    try {
      const enviados = await fn();
      if (this.prisma?.execucaoRotina?.create) {
        await this.prisma.execucaoRotina.create({
          data: {
            nomeRotina,
            iniciadoEm,
            duracaoMs: Date.now() - inicio,
            status: 'SUCESSO',
            detalhes: { enviados },
          },
        }).catch(() => undefined);
      }
      return enviados;
    } catch (err: any) {
      if (this.prisma?.execucaoRotina?.create) {
        await this.prisma.execucaoRotina.create({
          data: {
            nomeRotina,
            iniciadoEm,
            duracaoMs: Date.now() - inicio,
            status: 'FALHA',
            erro: err?.message?.slice(0, 500) || 'Erro na rotina',
          },
        }).catch(() => undefined);
      }
      throw err;
    }
  }

  /**
   * Cron diário às 9h para lembrar organizadores sobre eventos que acontecem em 7 dias.
   */
  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async lembreteEvento7Dias(agora = new Date()): Promise<number> {
    return this.registrarExecucaoRotina('lembretes:evento_7_dias', async () => {
      const inicioJanela = new Date(agora.getTime() + 6.5 * 24 * 60 * 60 * 1000);
      const fimJanela = new Date(agora.getTime() + 7.5 * 24 * 60 * 60 * 1000);

      const eventos = await this.prisma.evento.findMany({
        where: {
          status: StatusEvento.ATIVO,
          data: {
            gte: inicioJanela,
            lte: fimJanela,
          },
        },
        select: {
          id: true,
          nome: true,
          organizadorId: true,
        },
      });

      let enviados = 0;
      for (const ev of eventos) {
        const chave = `lembrete:evento:7dias:${ev.id}`;
        const podeEnviar = await this.registrarLembreteSeNaoEnviado(chave);
        if (!podeEnviar) continue;

        await this.notificacoes.notificar({
          usuarioId: ev.organizadorId,
          tipo: TipoNotificacao.LEMBRETE_EVENTO,
          titulo: 'Lembrete: seu evento acontece em 7 dias',
          mensagem: `O evento "${ev.nome}" será realizado em 7 dias. Verifique os preparativos e fornecedores contratados.`,
          link: `/eventos/${ev.id}`,
        });
        enviados++;
      }
      return enviados;
    });
  }

  /**
   * Cron diário às 9h para lembrar organizadores sobre eventos que acontecem em 1 dia (amanhã).
   */
  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async lembreteEvento1Dia(agora = new Date()): Promise<number> {
    return this.registrarExecucaoRotina('lembretes:evento_1_dia', async () => {
      const inicioJanela = new Date(agora.getTime() + 0.5 * 24 * 60 * 60 * 1000);
      const fimJanela = new Date(agora.getTime() + 1.5 * 24 * 60 * 60 * 1000);

      const eventos = await this.prisma.evento.findMany({
        where: {
          status: StatusEvento.ATIVO,
          data: {
            gte: inicioJanela,
            lte: fimJanela,
          },
        },
        select: {
          id: true,
          nome: true,
          organizadorId: true,
        },
      });

      let enviados = 0;
      for (const ev of eventos) {
        const chave = `lembrete:evento:1dia:${ev.id}`;
        const podeEnviar = await this.registrarLembreteSeNaoEnviado(chave);
        if (!podeEnviar) continue;

        await this.notificacoes.notificar({
          usuarioId: ev.organizadorId,
          tipo: TipoNotificacao.LEMBRETE_EVENTO,
          titulo: 'Lembrete: seu evento acontece amanhã',
          mensagem: `O grande dia está chegando! O evento "${ev.nome}" acontece amanhã.`,
          link: `/eventos/${ev.id}`,
        });
        enviados++;
      }

      return enviados;
    });
  }

  /**
   * Cron diário às 9h para lembrar organizadores cujo saldo da contratação vence em 3 dias.
   */
  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async lembreteSaldo3Dias(agora = new Date()): Promise<number> {
    return this.registrarExecucaoRotina('lembretes:saldo_3_dias', async () => {
      const inicioJanela = new Date(agora.getTime() + 2 * 24 * 60 * 60 * 1000);
      const fimJanela = new Date(agora.getTime() + 4 * 24 * 60 * 60 * 1000);

      const contratacoes = await this.prisma.contratacao.findMany({
        where: {
          status: StatusContratacao.ATIVA,
          saldoPagoEm: null,
          saldoRestante: { gt: 0 },
          saldoVenceEm: {
            gte: inicioJanela,
            lte: fimJanela,
          },
        },
        include: {
          evento: { select: { id: true, nome: true, organizadorId: true } },
          perfilFornecedor: { select: { nomeComercial: true } },
        },
      });

      let enviados = 0;
      for (const c of contratacoes) {
        const chave = `lembrete:saldo:3dias:${c.id}`;
        const podeEnviar = await this.registrarLembreteSeNaoEnviado(chave);
        if (!podeEnviar) continue;

        const valorFormatado = Number(c.saldoRestante).toFixed(2);
        await this.notificacoes.notificar({
          usuarioId: c.evento.organizadorId,
          tipo: TipoNotificacao.SALDO_A_VENCER,
          titulo: 'Lembrete: saldo da contratação a vencer em 3 dias',
          mensagem: `O saldo restante de R$ ${valorFormatado} para ${c.perfilFornecedor.nomeComercial} no evento "${c.evento.nome}" vence em 3 dias.`,
          link: `/organizador/contratacoes/${c.id}`,
        });
        enviados++;
      }

      return enviados;
    });
  }

  /**
   * Cron diário às 10h para solicitar avaliação dos dois lados após a conclusão do evento.
   */
  @Cron(CronExpression.EVERY_DAY_AT_10AM)
  async lembreteAvaliarAposEvento(agora = new Date()): Promise<number> {
    return this.registrarExecucaoRotina('lembretes:avaliar_apos_evento', async () => {
      const contratacoes = await this.prisma.contratacao.findMany({
        where: {
          status: StatusContratacao.ATIVA,
          evento: {
            status: StatusEvento.ATIVO,
            data: {
              lt: agora,
            },
          },
        },
        include: {
          evento: { select: { id: true, nome: true, organizadorId: true } },
          perfilFornecedor: { select: { id: true, usuarioId: true, nomeComercial: true } },
          avaliacoes: { select: { autor: true } },
        },
      });

      let enviados = 0;

      for (const c of contratacoes) {
        // 1. Organizador avalia fornecedor
        const organizadorAvaliou = c.avaliacoes.some((a) => a.autor === PapelAvaliacao.ORGANIZADOR);
        if (!organizadorAvaliou) {
          const chaveOrg = `lembrete:avaliar:organizador:${c.id}`;
          const podeEnviarOrg = await this.registrarLembreteSeNaoEnviado(chaveOrg);
          if (podeEnviarOrg) {
            await this.notificacoes.notificar({
              usuarioId: c.evento.organizadorId,
              tipo: TipoNotificacao.LEMBRETE_AVALIACAO,
              titulo: 'Avalie o fornecedor do seu evento',
              mensagem: `O evento "${c.evento.nome}" foi realizado. Avalie o serviço prestado por ${c.perfilFornecedor.nomeComercial}.`,
              link: `/organizador/contratacoes/${c.id}`,
            });
            enviados++;
          }
        }

        // 2. Fornecedor avalia organizador
        const fornecedorAvaliou = c.avaliacoes.some((a) => a.autor === PapelAvaliacao.FORNECEDOR);
        if (!fornecedorAvaliou) {
          const chaveForn = `lembrete:avaliar:fornecedor:${c.id}`;
          const podeEnviarForn = await this.registrarLembreteSeNaoEnviado(chaveForn);
          if (podeEnviarForn) {
            await this.notificacoes.notificar({
              usuarioId: c.perfilFornecedor.usuarioId,
              tipo: TipoNotificacao.LEMBRETE_AVALIACAO,
              titulo: 'Avalie o organizador do evento',
              mensagem: `O evento "${c.evento.nome}" foi realizado. Conte-nos como foi prestar serviço para o organizador.`,
              link: `/fornecedor/contratacoes/${c.id}`,
            });
            enviados++;
          }
        }
      }

      return enviados;
    });
  }
}
