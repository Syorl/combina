import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AcaoAuditoria,
  PapelCancelamento,
  Prisma,
  SituacaoRespostaMudancaData,
  StatusContratacao,
  StatusMudancaData,
  TipoNotificacao,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { ConfirmarMudancaDataDto } from '../dto/confirmar-mudanca-data.dto';
import { ResponderMudancaDataDto } from '../dto/responder-mudanca-data.dto';
import { SolicitarMudancaDataDto } from '../dto/solicitar-mudanca-data.dto';
import { MudancaDataRepository } from '../repository/mudanca-data.repository';

@Injectable()
export class MudancaDataService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mudancaDataRepo: MudancaDataRepository,
    private readonly notificacoes: NotificacoesService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async solicitarAlteracaoData(organizadorId: string, eventoId: string, dto: SolicitarMudancaDataDto) {
    const evento = await this.prisma.evento.findUnique({
      where: { id: eventoId },
    });

    if (!evento || evento.organizadorId !== organizadorId) {
      throw new NotFoundException('Evento não encontrado');
    }

    if (evento.status === 'CANCELADO') {
      throw new BadRequestException('Evento cancelado não permite alterações');
    }

    const novaData = new Date(dto.novaData);
    if (Number.isNaN(novaData.getTime()) || novaData <= new Date()) {
      throw new BadRequestException('A nova data do evento deve ser futura');
    }

    // Busca contratações ativas ou pré-reservadas
    const contratacoes = await this.prisma.contratacao.findMany({
      where: {
        eventoId,
        status: { in: [StatusContratacao.ATIVA, StatusContratacao.PRE_RESERVADA] },
      },
      include: {
        perfilFornecedor: {
          select: {
            id: true,
            usuarioId: true,
            nomeComercial: true,
          },
        },
      },
    });

    // Se não há contratações ativas, atualiza a data do evento imediatamente
    if (contratacoes.length === 0) {
      await this.prisma.$transaction(async (tx) => {
        await tx.evento.update({
          where: { id: eventoId },
          data: { data: novaData },
        });

        await this.auditoria.registrarEm(tx, {
          acao: AcaoAuditoria.EVENTO_DATA_ALTERADA,
          atorId: organizadorId,
          alvoTipo: 'evento',
          alvoId: eventoId,
        });
      });

      return {
        mensagem: 'Data do evento alterada com sucesso.',
        novaData,
        solicitacao: null,
      };
    }

    // Cancela solicitações pendentes anteriores
    await this.mudancaDataRepo.cancelarSolicitacoesPendentes(eventoId);

    // Prazo de resposta: 72 horas
    const prazoRespostaEm = new Date(Date.now() + 72 * 60 * 60 * 1000);

    const solicitacao = await this.mudancaDataRepo.criarSolicitacaoComRespostas({
      eventoId,
      dataAtual: evento.data!,
      novaDataProposta: novaData,
      prazoRespostaEm,
      contratacoes: contratacoes.map((c) => ({
        id: c.id,
        perfilFornecedorId: c.perfilFornecedorId,
      })),
    });

    // Notifica cada fornecedor
    for (const c of contratacoes) {
      const resp = solicitacao.respostas.find((r) => r.contratacaoId === c.id);
      await this.notificacoes.notificar({
        usuarioId: c.perfilFornecedor.usuarioId,
        tipo: TipoNotificacao.MUDANCA_DATA_SOLICITADA,
        titulo: 'Solicitação de mudança de data',
        mensagem: `O organizador solicitou alterar a data do evento "${evento.nome}" para ${novaData.toLocaleDateString('pt-BR')}. Responda em até 72 horas.`,
        link: `/fornecedor/pedidos-mudanca-data/${resp?.id ?? ''}`,
      });
    }

    return solicitacao;
  }

  async listarPedidosPorFornecedor(fornecedorUsuarioId: string, situacao?: SituacaoRespostaMudancaData) {
    const perfil = await this.prisma.perfilFornecedor.findUnique({
      where: { usuarioId: fornecedorUsuarioId },
    });

    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado.');
    }

    return this.mudancaDataRepo.listarPedidosPorFornecedor(perfil.id, situacao);
  }

  async buscarPedidoPorId(fornecedorUsuarioId: string, respostaId: string) {
    const resposta = await this.mudancaDataRepo.buscarRespostaPorId(respostaId);

    if (!resposta || resposta.perfilFornecedor.usuarioId !== fornecedorUsuarioId) {
      throw new NotFoundException('Pedido de mudança de data não encontrado.');
    }

    return resposta;
  }

  async responder(fornecedorUsuarioId: string, respostaId: string, dto: ResponderMudancaDataDto) {
    const resposta = await this.mudancaDataRepo.buscarRespostaPorId(respostaId);

    if (!resposta || resposta.perfilFornecedor.usuarioId !== fornecedorUsuarioId) {
      throw new NotFoundException('Pedido de mudança de data não encontrado.');
    }

    if (resposta.solicitacaoMudanca.status !== StatusMudancaData.PENDENTE) {
      throw new BadRequestException('Esta solicitação de mudança de data não está mais pendente.');
    }

    let custoAdicional = 0;
    if (dto.situacao === SituacaoRespostaMudancaData.DISPONIVEL_COM_CUSTO) {
      if (dto.custoAdicional === undefined || dto.custoAdicional <= 0) {
        throw new BadRequestException('Para disponibilidade com custo adicional, informe um valor maior que zero.');
      }
      custoAdicional = dto.custoAdicional;
    } else {
      custoAdicional = 0;
    }

    const agora = new Date();
    const atualizada = await this.mudancaDataRepo.atualizarResposta(respostaId, {
      situacao: dto.situacao,
      custoAdicional,
      observacao: dto.observacao?.trim() || null,
      respondidoEm: agora,
    });

    // Notifica o organizador do evento
    await this.notificacoes.notificar({
      usuarioId: resposta.solicitacaoMudanca.evento.organizadorId,
      tipo: TipoNotificacao.MUDANCA_DATA_RESPONDIDA,
      titulo: 'Resposta sobre mudança de data',
      mensagem: `O fornecedor ${resposta.perfilFornecedor.nomeComercial} respondeu sobre a mudança de data do evento "${resposta.solicitacaoMudanca.evento.nome}".`,
      link: `/eventos/${resposta.solicitacaoMudanca.evento.id}/mudanca-data`,
    });

    return atualizada;
  }

  async confirmarAlteracaoData(organizadorId: string, eventoId: string, dto: ConfirmarMudancaDataDto) {
    const evento = await this.prisma.evento.findUnique({
      where: { id: eventoId },
    });

    if (!evento || evento.organizadorId !== organizadorId) {
      throw new NotFoundException('Evento não encontrado');
    }

    const solicitacao = await this.mudancaDataRepo.buscarSolicitacaoPendentePorEvento(eventoId);
    if (!solicitacao) {
      throw new NotFoundException('Nenhuma solicitação de mudança de data pendente encontrada para este evento.');
    }

    // Verifica se todos responderam
    const pendentes = solicitacao.respostas.filter((r) => r.situacao === SituacaoRespostaMudancaData.PENDENTE);
    if (pendentes.length > 0) {
      throw new BadRequestException('Não é possível confirmar a mudança de data enquanto houver fornecedores pendentes de resposta.');
    }

    // Verifica indisponíveis
    const indisponiveis = solicitacao.respostas.filter((r) => r.situacao === SituacaoRespostaMudancaData.INDISPONIVEL);
    if (indisponiveis.length > 0 && !dto.cancelarIndisponiveis) {
      throw new BadRequestException('Há fornecedores indisponíveis na nova data. Marque a opção de cancelar os serviços indisponíveis para confirmar.');
    }

    // Custos extras
    const comCusto = solicitacao.respostas.filter((r) => r.situacao === SituacaoRespostaMudancaData.DISPONIVEL_COM_CUSTO);
    const totalCustoExtra = comCusto.reduce((acc, r) => acc + Number(r.custoAdicional), 0);

    if (totalCustoExtra > 0 && !dto.aceitaCustoExtra) {
      throw new BadRequestException('Existem custos adicionais solicitados pelos fornecedores. Confirme o aceite do custo extra para prosseguir.');
    }

    const agora = new Date();
    const novaData = solicitacao.novaDataProposta;

    await this.prisma.$transaction(async (tx) => {
      // 1. Atualiza a data do evento
      await tx.evento.update({
        where: { id: eventoId },
        data: { data: novaData },
      });

      // 2. Trata fornecedores indisponíveis (cancela sem multa)
      for (const ind of indisponiveis) {
        await tx.contratacao.update({
          where: { id: ind.contratacaoId },
          data: {
            status: StatusContratacao.CANCELADA,
            canceladoPor: PapelCancelamento.FORNECEDOR,
            motivoCancelamento: 'Fornecedor indisponível para nova data do evento',
            canceladaEm: agora,
          },
        });

        // Libera bloqueio de agenda do fornecedor indisponível
        await tx.bloqueioAgenda.deleteMany({
          where: {
            perfilFornecedorId: ind.perfilFornecedorId,
            motivo: 'EVENTO_CONTRATADO',
            dataInicio: {
              gte: new Date(new Date(solicitacao.dataAtual).setHours(0, 0, 0, 0)),
              lte: new Date(new Date(solicitacao.dataAtual).setHours(23, 59, 59, 999)),
            },
          },
        });
      }

      // 3. Trata fornecedores disponíveis (com ou sem custo)
      const disponiveis = solicitacao.respostas.filter(
        (r) =>
          r.situacao === SituacaoRespostaMudancaData.DISPONIVEL ||
          r.situacao === SituacaoRespostaMudancaData.DISPONIVEL_COM_CUSTO,
      );

      for (const disp of disponiveis) {
        const custoExtra = Number(disp.custoAdicional) || 0;
        const contratacaoAtual = disp.contratacao;

        const novoValor = new Prisma.Decimal(Number(contratacaoAtual.valor) + custoExtra);
        const novoSaldo = new Prisma.Decimal(Number(contratacaoAtual.saldoRestante) + custoExtra);

        // Vencimento do saldo: 30 dias antes da nova data
        const saldoVenceEm = new Date(novaData.getTime() - 30 * 24 * 60 * 60 * 1000);

        await tx.contratacao.update({
          where: { id: disp.contratacaoId },
          data: {
            valor: novoValor,
            saldoRestante: novoSaldo,
            saldoVenceEm: saldoVenceEm > agora ? saldoVenceEm : agora,
          },
        });

        // Atualiza agenda: remove bloqueio na data antiga e cria na nova data
        await tx.bloqueioAgenda.deleteMany({
          where: {
            perfilFornecedorId: disp.perfilFornecedorId,
            motivo: 'EVENTO_CONTRATADO',
            dataInicio: {
              gte: new Date(new Date(solicitacao.dataAtual).setHours(0, 0, 0, 0)),
              lte: new Date(new Date(solicitacao.dataAtual).setHours(23, 59, 59, 999)),
            },
          },
        });

        const inicioDia = new Date(new Date(novaData).setHours(0, 0, 0, 0));
        const fimDia = new Date(new Date(novaData).setHours(23, 59, 59, 999));

        await tx.bloqueioAgenda.create({
          data: {
            perfilFornecedorId: disp.perfilFornecedorId,
            dataInicio: inicioDia,
            dataFim: fimDia,
            motivo: 'EVENTO_CONTRATADO',
          },
        });

        // Notifica o fornecedor
        await this.notificacoes.notificar(
          {
            usuarioId: disp.perfilFornecedor.usuarioId,
            tipo: TipoNotificacao.MUDANCA_DATA_CONFIRMADA,
            titulo: 'Mudança de data confirmada',
            mensagem: `A nova data do evento "${evento.nome}" foi confirmada para ${novaData.toLocaleDateString('pt-BR')}.`,
            link: `/fornecedor/contratacoes/${disp.contratacaoId}`,
          },
          tx,
        );
      }

      // 4. Atualiza a solicitação de mudança de data
      await tx.solicitacaoMudancaData.update({
        where: { id: solicitacao.id },
        data: {
          status: StatusMudancaData.CONFIRMADA,
          confirmadaEm: agora,
          aceitaCustoExtra: Boolean(dto.aceitaCustoExtra),
          totalCustoExtra: new Prisma.Decimal(totalCustoExtra),
        },
      });

      // 5. Registra auditoria
      await this.auditoria.registrarEm(tx, {
        acao: AcaoAuditoria.EVENTO_DATA_ALTERADA,
        atorId: organizadorId,
        alvoTipo: 'evento',
        alvoId: eventoId,
      });
    });

    return {
      mensagem: 'Data do evento alterada com sucesso.',
      solicitacaoId: solicitacao.id,
      novaData,
      totalCustoExtra,
    };
  }

  async buscarSolicitacaoPendente(organizadorId: string, eventoId: string) {
    const evento = await this.prisma.evento.findUnique({
      where: { id: eventoId },
    });

    if (!evento || evento.organizadorId !== organizadorId) {
      throw new NotFoundException('Evento não encontrado');
    }

    return this.mudancaDataRepo.buscarSolicitacaoPendentePorEvento(eventoId);
  }
}
