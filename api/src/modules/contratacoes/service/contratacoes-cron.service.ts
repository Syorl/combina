import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  Prisma,
  StatusContratacao,
  StatusOcorrencia,
  StatusPagamento,
  TipoNotificacao,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { adicionarDiasUteis } from '../utils/dias-uteis.util';

@Injectable()
export class ContratacoesCronService {
  private readonly logger = new Logger(ContratacoesCronService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificacoes: NotificacoesService,
  ) {}

  /**
   * Gancho para verificação de ocorrências abertas ou em análise.
   * Se houver ocorrência pendente de resolução, congela o repasse financeiro.
   */
  async temOcorrenciaAberta(contratacaoId: string): Promise<boolean> {
    const ocorrencia = await this.prisma.ocorrencia.findFirst({
      where: {
        contratacaoId,
        status: { in: [StatusOcorrencia.ABERTA, StatusOcorrencia.EM_ANALISE] },
      },
    });
    return Boolean(ocorrencia);
  }

  /**
   * Cron job executado a cada 10 minutos para expirar pré-reservas que excederam 48 horas sem pagamento do sinal.
   * Libera a data na agenda do fornecedor de forma idempotente.
   */
  @Cron('*/10 * * * *')
  async expirarPreReservas(): Promise<number> {
    const agora = new Date();

    const preReservasVencidas = await this.prisma.contratacao.findMany({
      where: {
        status: StatusContratacao.PRE_RESERVADA,
        preReservaExpiraEm: { lte: agora },
      },
      include: {
        evento: { select: { id: true, nome: true, organizadorId: true } },
        perfilFornecedor: { select: { id: true, usuarioId: true, nomeComercial: true } },
      },
    });

    if (preReservasVencidas.length === 0) {
      return 0;
    }

    let expiradas = 0;

    for (const c of preReservasVencidas) {
      try {
        await this.prisma.$transaction(async (tx) => {
          const res = await tx.contratacao.updateMany({
            where: {
              id: c.id,
              status: StatusContratacao.PRE_RESERVADA,
              preReservaExpiraEm: { lte: agora },
            },
            data: {
              status: StatusContratacao.EXPIRADA,
            },
          });

          if (res.count === 1) {
            expiradas++;

            // Notifica o organizador
            await this.notificacoes.notificar(
              {
                usuarioId: c.evento.organizadorId,
                tipo: TipoNotificacao.PRE_RESERVA_EXPIRADA,
                titulo: 'Pré-reserva expirada',
                mensagem: `O prazo de 48h para pagamento do sinal da contratação com ${c.perfilFornecedor.nomeComercial} expirou.`,
                link: `/organizador/contratacoes/${c.id}`,
              },
              tx,
            );

            // Notifica o fornecedor
            await this.notificacoes.notificar(
              {
                usuarioId: c.perfilFornecedor.usuarioId,
                tipo: TipoNotificacao.PRE_RESERVA_EXPIRADA,
                titulo: 'Pré-reserva expirada',
                mensagem: `A pré-reserva para o evento "${c.evento.nome}" expirou sem pagamento do sinal. Sua data foi liberada.`,
                link: `/fornecedor/contratacoes/${c.id}`,
              },
              tx,
            );
          }
        });
      } catch (erro) {
        this.logger.error(`Erro ao expirar pré-reserva ${c.id}: ${String(erro)}`);
      }
    }

    return expiradas;
  }

  /**
   * Cron diário às 9h para notificar organizadores sobre o saldo restante que vence 30 dias antes do evento.
   * Disparado com antecedência de 35 dias (5 dias antes do vencimento do saldo).
   */
  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async notificarSaldoAVencer(): Promise<number> {
    const agora = new Date();
    // 35 dias no futuro (com janela de 24 horas)
    const inicioJanela = new Date(agora.getTime() + 34 * 24 * 60 * 60 * 1000);
    const fimJanela = new Date(agora.getTime() + 36 * 24 * 60 * 60 * 1000);

    const contratacoesAlvo = await this.prisma.contratacao.findMany({
      where: {
        status: StatusContratacao.ATIVA,
        saldoPagoEm: null,
        saldoRestante: { gt: 0 },
        evento: {
          data: {
            gte: inicioJanela,
            lte: fimJanela,
          },
        },
      },
      include: {
        evento: { select: { id: true, nome: true, organizadorId: true, data: true } },
        perfilFornecedor: { select: { nomeComercial: true } },
      },
    });

    let notificadas = 0;

    for (const c of contratacoesAlvo) {
      // Verifica se já enviou notificação SALDO_A_VENCER para esta contratação
      const jaNotificado = await this.prisma.notificacao.findFirst({
        where: {
          usuarioId: c.evento.organizadorId,
          tipo: TipoNotificacao.SALDO_A_VENCER,
          link: `/organizador/contratacoes/${c.id}`,
        },
      });

      if (!jaNotificado) {
        await this.notificacoes.notificar({
          usuarioId: c.evento.organizadorId,
          tipo: TipoNotificacao.SALDO_A_VENCER,
          titulo: 'Saldo da contratação a vencer',
          mensagem: `O saldo de R$ ${c.saldoRestante.toFixed(2)} referente ao serviço com ${c.perfilFornecedor.nomeComercial} para o evento "${c.evento.nome}" vence em breve (30 dias antes do evento).`,
          link: `/organizador/contratacoes/${c.id}`,
        });
        notificadas++;
      }
    }

    return notificadas;
  }

  /**
   * Cron diário às 10h para repasse dos pagamentos em custódia ao fornecedor.
   * Ocorre 2 dias úteis após a data do evento caso não haja ocorrência aberta.
   */
  @Cron(CronExpression.EVERY_DAY_AT_10AM)
  async processarRepassesCustodia(): Promise<number> {
    const agora = new Date();

    // Contratações ativas com pagamentos em custódia
    const contratacoes = await this.prisma.contratacao.findMany({
      where: {
        status: StatusContratacao.ATIVA,
        pagamentos: {
          some: {
            status: StatusPagamento.EM_CUSTODIA,
          },
        },
      },
      include: {
        evento: { select: { id: true, nome: true, data: true } },
        perfilFornecedor: { select: { id: true, usuarioId: true, nomeComercial: true } },
        pagamentos: {
          where: {
            status: StatusPagamento.EM_CUSTODIA,
          },
        },
      },
    });

    let repassesRealizados = 0;

    for (const c of contratacoes) {
      if (!c.evento.data) continue;
      // Data de liberação: data do evento + 2 dias úteis
      const dataLiberacao = adicionarDiasUteis(c.evento.data, 2);

      if (agora >= dataLiberacao) {
        const ocorrenciaAberta = await this.temOcorrenciaAberta(c.id);

        if (!ocorrenciaAberta && c.pagamentos.length > 0) {
          const valorTotalRepasse = c.pagamentos.reduce(
            (acc, p) => acc.plus(p.valor),
            new Prisma.Decimal(0),
          );

          await this.prisma.$transaction(async (tx) => {
            const dataRepasse = new Date();

            await tx.pagamento.updateMany({
              where: {
                contratacaoId: c.id,
                status: StatusPagamento.EM_CUSTODIA,
              },
              data: {
                status: StatusPagamento.REPASSADO,
                repassadoEm: dataRepasse,
              },
            });

            await tx.contratacao.update({
              where: { id: c.id },
              data: {
                repassadoEm: dataRepasse,
              },
            });

            await this.notificacoes.notificar(
              {
                usuarioId: c.perfilFornecedor.usuarioId,
                tipo: TipoNotificacao.REPASSE_LIBERADO,
                titulo: 'Repasse financeiro liberado',
                mensagem: `O repasse de R$ ${valorTotalRepasse.toFixed(2)} referente ao evento "${c.evento.nome}" foi liberado da custódia.`,
                link: `/fornecedor/contratacoes/${c.id}`,
              },
              tx,
            );
          });

          repassesRealizados++;
        }
      }
    }

    return repassesRealizados;
  }
}
