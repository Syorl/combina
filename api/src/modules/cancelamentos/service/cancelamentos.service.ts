import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PapelCancelamento,
  Prisma,
  StatusContratacao,
  StatusPagamento,
  TipoNotificacao,
  TipoPagamento,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import {
  SELECT_CONTRATACAO,
  type ContratacaoProjetada,
} from '../../contratacoes/repository/contratacao.select';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import { PagamentosService } from '../../pagamentos/service/pagamentos.service';
import { CancelarContratacaoDto } from '../dto/cancelar-contratacao.dto';
import { calcularReembolso } from './reembolso.util';

@Injectable()
export class CancelamentosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pagamentos: PagamentosService,
    private readonly notificacoes: NotificacoesService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async cancelar(
    usuarioId: string,
    contratacaoId: string,
    dto: CancelarContratacaoDto,
  ): Promise<ContratacaoProjetada> {
    const contratacao = await this.prisma.contratacao.findUnique({
      where: { id: contratacaoId },
      select: {
        id: true,
        valor: true,
        status: true,
        evento: {
          select: {
            organizadorId: true,
            data: true,
            nome: true,
          },
        },
        perfilFornecedor: {
          select: {
            usuarioId: true,
            nomeComercial: true,
          },
        },
      },
    });

    if (!contratacao) {
      throw new NotFoundException('Contratação não encontrada');
    }

    let papel: PapelCancelamento;
    if (contratacao.evento.organizadorId === usuarioId) {
      papel = PapelCancelamento.ORGANIZADOR;
    } else if (contratacao.perfilFornecedor.usuarioId === usuarioId) {
      papel = PapelCancelamento.FORNECEDOR;
    } else {
      throw new NotFoundException('Contratação não encontrada');
    }

    if (contratacao.status !== StatusContratacao.ATIVA) {
      throw new ConflictException('Contratação já cancelada ou não está ativa');
    }

    const agora = new Date();
    if (contratacao.evento.data && agora >= contratacao.evento.data) {
      throw new BadRequestException('Não é possível cancelar contratação após a data do evento');
    }

    return this.prisma.$transaction(async (tx) => {
      const res = await tx.contratacao.updateMany({
        where: {
          id: contratacaoId,
          status: StatusContratacao.ATIVA,
        },
        data: {
          status: StatusContratacao.CANCELADA,
          canceladoPor: papel,
          motivoCancelamento: dto.motivo.trim(),
          canceladaEm: agora,
        },
      });

      if (res.count !== 1) {
        throw new ConflictException('Contratação já cancelada ou não está ativa');
      }

      // Libera o bloqueio de agenda gerado por esta contratação
      await tx.bloqueioAgenda.deleteMany({
        where: {
          contratacaoId,
        },
      });

      const pagamentosEfetuados = await tx.pagamento.findMany({
        where: {
          contratacaoId,
          tipo: { in: [TipoPagamento.SINAL, TipoPagamento.SALDO, TipoPagamento.PAGAMENTO] },
          status: { in: [StatusPagamento.PAGO, StatusPagamento.EM_CUSTODIA] },
        },
      });

      const totalPago =
        pagamentosEfetuados.length > 0
          ? pagamentosEfetuados.reduce((acc, p) => acc.add(p.valor), new Prisma.Decimal(0))
          : contratacao.valor;

      const valorReembolso = calcularReembolso(
        papel,
        totalPago,
        contratacao.evento.data ?? agora,
        agora,
      );

      if (valorReembolso.greaterThan(0)) {
        await this.pagamentos.processarReembolsoSimulado(
          contratacaoId,
          valorReembolso,
          tx,
        );

        await tx.pagamento.updateMany({
          where: {
            contratacaoId,
            status: StatusPagamento.EM_CUSTODIA,
          },
          data: {
            status: StatusPagamento.REEMBOLSADO,
          },
        });
      }

      if (papel === PapelCancelamento.FORNECEDOR) {
        const expiraEm = new Date(agora);
        expiraEm.setFullYear(expiraEm.getFullYear() + 1);

        await tx.creditoOrganizador.create({
          data: {
            organizadorId: contratacao.evento.organizadorId,
            contratacaoOrigemId: contratacaoId,
            valor: new Prisma.Decimal('100.00'),
            saldo: new Prisma.Decimal('100.00'),
            expiraEm,
          },
        });

        await this.notificacoes.notificar(
          {
            usuarioId: contratacao.evento.organizadorId,
            tipo: TipoNotificacao.CREDITO_RECEBIDO,
            titulo: 'Crédito de compensação recebido',
            mensagem: `Você recebeu R$ 100,00 em créditos pelo cancelamento de ${contratacao.perfilFornecedor.nomeComercial}. Válido por 12 meses.`,
            link: '/organizador/creditos',
          },
          tx,
        );
      }

      const destinatarioId =
        papel === PapelCancelamento.ORGANIZADOR
          ? contratacao.perfilFornecedor.usuarioId
          : contratacao.evento.organizadorId;

      const mensagem =
        papel === PapelCancelamento.ORGANIZADOR
          ? `A contratação para o evento "${contratacao.evento.nome}" foi cancelada pelo organizador.`
          : `A contratação com ${contratacao.perfilFornecedor.nomeComercial} para o evento "${contratacao.evento.nome}" foi cancelada pelo fornecedor. Reembolso: R$ ${valorReembolso.toFixed(2)}.`;

      const link =
        papel === PapelCancelamento.ORGANIZADOR
          ? `/fornecedor/contratacoes/${contratacaoId}`
          : `/organizador/contratacoes/${contratacaoId}`;

      await this.notificacoes.notificar(
        {
          usuarioId: destinatarioId,
          tipo: TipoNotificacao.CONTRATACAO_CANCELADA,
          titulo: 'Contratação cancelada',
          mensagem,
          link,
        },
        tx,
      );

      await this.auditoria.registrarEm(tx, {
        acao: 'CONTRATACAO_CANCELADA',
        atorId: usuarioId,
        alvoTipo: 'contratacao',
        alvoId: contratacaoId,
        detalhes: { papel },
      });

      return tx.contratacao.findUniqueOrThrow({
        where: { id: contratacaoId },
        select: SELECT_CONTRATACAO,
      });
    });
  }
}
