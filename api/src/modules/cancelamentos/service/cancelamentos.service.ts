import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PapelCancelamento,
  StatusContratacao,
  TipoNotificacao,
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
    if (agora >= contratacao.evento.data) {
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

      const valorReembolso = calcularReembolso(
        papel,
        contratacao.valor,
        contratacao.evento.data,
        agora,
      );

      await this.pagamentos.processarReembolsoSimulado(
        contratacaoId,
        valorReembolso,
        tx,
      );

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
