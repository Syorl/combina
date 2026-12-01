import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { EtapaDiaD, TipoNotificacao } from '../../../generated/prisma/client';
import { ChatGateway } from '../../chat/gateway/chat.gateway';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { AtualizarStatusDiaDDto } from '../dto/atualizar-status-dia-d.dto';
import { DiaDRepository } from '../repository/dia-d.repository';
import { estaNoPeriodoDiaD, obterJanelaDiaD } from './dia-d-janela.util';

export const ROTULOS_ETAPA_DIA_D: Record<EtapaDiaD, string> = {
  A_CAMINHO: 'A caminho',
  CHEGOU: 'Chegou',
  MONTANDO: 'Montando',
  PRONTO: 'Pronto',
  FINALIZADO: 'Finalizado',
};

@Injectable()
export class DiaDService {
  private readonly logger = new Logger(DiaDService.name);

  constructor(
    private readonly repo: DiaDRepository,
    private readonly notificacoes: NotificacoesService,
    @Optional() private readonly chatGateway?: ChatGateway,
  ) {}

  async obterPainelDiaD(usuarioId: string, eventoId: string) {
    const evento = await this.repo.buscarEventoComDetalhesDiaD(eventoId);
    if (!evento) {
      throw new NotFoundException('Evento não encontrado.');
    }

    const ehOrganizador = evento.organizadorId === usuarioId;
    const ehEquipe = evento.membros.some((m) => m.usuarioId === usuarioId);
    if (!ehOrganizador && !ehEquipe) {
      throw new ForbiddenException('Apenas o organizador e membros da equipe podem acessar o Modo Dia D.');
    }

    const agora = new Date();
    const noDiaD = estaNoPeriodoDiaD(evento.data, agora);
    const janela = evento.data ? obterJanelaDiaD(evento.data) : null;

    // Próximo marco do cronograma
    let proximoMarco: {
      id: string;
      atividade: string;
      horario: string;
      frase: string;
      minutos: number;
    } | null = null;

    if (evento.itensCronograma.length > 0) {
      const futuros = evento.itensCronograma.filter((i) => i.inicio.getTime() >= agora.getTime());
      if (futuros.length > 0) {
        const item = futuros[0];
        const diffMin = Math.round((item.inicio.getTime() - agora.getTime()) / 60000);
        proximoMarco = {
          id: item.id,
          atividade: item.atividade,
          horario: item.inicio.toISOString(),
          frase: diffMin <= 0 ? `${item.atividade} acontecendo agora` : `${item.atividade} em ${diffMin} min`,
          minutos: diffMin,
        };
      } else {
        const ultimo = evento.itensCronograma[evento.itensCronograma.length - 1];
        proximoMarco = {
          id: ultimo.id,
          atividade: ultimo.atividade,
          horario: ultimo.inicio.toISOString(),
          frase: 'Último marco do cronograma concluído',
          minutos: 0,
        };
      }
    }

    // Cartões dos fornecedores
    const fornecedores = evento.contratacoes.map((c) => {
      const solicitacaoId = c.proposta?.solicitacao?.id ?? null;
      const categoria = c.proposta?.solicitacao?.servico?.categoria ?? 'SERVICO';
      const tituloServico = c.proposta?.solicitacao?.servico?.titulo ?? 'Serviço';

      const ultimoHistorico = c.historicoDiaD[0];

      return {
        contratacaoId: c.id,
        perfilFornecedorId: c.perfilFornecedor.id,
        nomeComercial: c.perfilFornecedor.nomeComercial,
        telefone: c.perfilFornecedor.telefone ?? null,
        solicitacaoId,
        categoria,
        tituloServico,
        horarioCombinado: evento.horarioInicio ?? null,
        etapaAtual: c.etapaDiaD ?? null,
        rotuloEtapa: c.etapaDiaD ? ROTULOS_ETAPA_DIA_D[c.etapaDiaD] : 'Pendente de check-in',
        atualizadoEm: ultimoHistorico?.criadoEm ?? null,
        atualizadoPor: ultimoHistorico?.autor?.nome ?? null,
        historico: c.historicoDiaD.map((h) => ({
          id: h.id,
          etapa: h.etapa,
          rotuloEtapa: ROTULOS_ETAPA_DIA_D[h.etapa],
          criadoEm: h.criadoEm,
          autorNome: h.autor.nome,
        })),
      };
    });

    // Tarefas do dia
    const tarefasDoDia = evento.tarefas.map((t) => ({
      id: t.id,
      titulo: t.titulo,
      descricao: t.descricao,
      status: t.status,
      prazo: t.prazo,
      responsavelNome: t.responsavelUsuario?.nome ?? null,
    }));

    return {
      evento: {
        id: evento.id,
        nome: evento.nome,
        data: evento.data,
        horarioInicio: evento.horarioInicio,
        horarioFim: evento.horarioFim,
        endereco: evento.endereco,
        cidade: evento.cidade,
        uf: evento.uf,
        convidadosEstimados: evento.convidadosEstimados,
      },
      estaNoDiaD: noDiaD,
      janelaInicio: janela?.inicio ?? null,
      janelaFim: janela?.fim ?? null,
      proximoMarco,
      cronograma: evento.itensCronograma.map((i) => ({
        id: i.id,
        atividade: i.atividade,
        inicio: i.inicio,
        fim: i.fim,
        local: i.local,
        observacao: i.observacao,
      })),
      fornecedores,
      tarefasDoDia,
      convidados: {
        confirmados: evento.convidadosEstimados ?? 0,
        checkin: 0,
      },
    };
  }

  async obterStatusContratacao(usuarioId: string, contratacaoId: string) {
    const c = await this.repo.buscarContratacaoDiaD(contratacaoId);
    if (!c) {
      throw new NotFoundException('Contratação não encontrada.');
    }

    const ehFornecedor = c.perfilFornecedor.usuarioId === usuarioId;
    const ehOrganizador = c.evento.organizadorId === usuarioId;
    const ehEquipe = c.evento.membros.some((m) => m.usuarioId === usuarioId);

    if (!ehFornecedor && !ehOrganizador && !ehEquipe) {
      throw new ForbiddenException('Acesso não autorizado a esta contratação.');
    }

    const agora = new Date();
    const noDiaD = estaNoPeriodoDiaD(c.evento.data, agora);

    return {
      contratacaoId: c.id,
      eventoId: c.evento.id,
      eventoNome: c.evento.nome,
      eventoData: c.evento.data,
      horarioInicio: c.evento.horarioInicio,
      estaNoDiaD: noDiaD,
      etapaAtual: c.etapaDiaD ?? null,
      rotuloEtapa: c.etapaDiaD ? ROTULOS_ETAPA_DIA_D[c.etapaDiaD] : 'Pendente de check-in',
      historico: c.historicoDiaD.map((h) => ({
        id: h.id,
        etapa: h.etapa,
        rotuloEtapa: ROTULOS_ETAPA_DIA_D[h.etapa],
        criadoEm: h.criadoEm,
        autorNome: h.autor.nome,
      })),
    };
  }

  async atualizarStatusContratacao(
    usuarioId: string,
    contratacaoId: string,
    dto: AtualizarStatusDiaDDto,
  ) {
    const c = await this.repo.buscarContratacaoDiaD(contratacaoId);
    if (!c) {
      throw new NotFoundException('Contratação não encontrada.');
    }

    const ehFornecedor = c.perfilFornecedor.usuarioId === usuarioId;
    const ehOrganizador = c.evento.organizadorId === usuarioId;
    const ehEquipe = c.evento.membros.some((m) => m.usuarioId === usuarioId);

    if (!ehFornecedor && !ehOrganizador && !ehEquipe) {
      throw new ForbiddenException('Apenas o fornecedor ou a equipe do evento podem alterar o status no Dia D.');
    }

    if (c.status !== 'ATIVA') {
      throw new BadRequestException('Apenas contratações ativas podem registrar status no Dia D.');
    }

    const agora = new Date();
    if (!estaNoPeriodoDiaD(c.evento.data, agora)) {
      throw new BadRequestException(
        'O Modo Dia D só funciona no dia do evento (a partir das 18h da véspera até 12h após o dia).',
      );
    }

    // Não pode voltar de FINALIZADO
    if (c.etapaDiaD === EtapaDiaD.FINALIZADO && dto.etapa !== EtapaDiaD.FINALIZADO) {
      throw new BadRequestException('Não é possível alterar o status de um serviço já finalizado.');
    }

    const { contratacao, statusRegistro } = await this.repo.atualizarStatusContratacao(
      contratacaoId,
      dto.etapa,
      usuarioId,
    );

    const payloadSocket = {
      contratacaoId,
      eventoId: c.evento.id,
      etapa: dto.etapa,
      rotuloEtapa: ROTULOS_ETAPA_DIA_D[dto.etapa],
      fornecedorNome: c.perfilFornecedor.nomeComercial,
      quando: statusRegistro.criadoEm.toISOString(),
      autorId: usuarioId,
    };

    // Socket em tempo real para o organizador e fornecedor
    if (this.chatGateway) {
      this.chatGateway.emitirParaUsuario(c.evento.organizadorId, 'diad:status', payloadSocket);
      this.chatGateway.emitirParaUsuario(c.perfilFornecedor.usuarioId, 'diad:status', payloadSocket);
      this.chatGateway.emitirParaSala(`evento:${c.evento.id}`, 'diad:status', payloadSocket);
    }

    // Se quem fez o check-in foi o fornecedor, envia notificação ao organizador
    if (ehFornecedor) {
      try {
        await this.notificacoes.notificar({
          usuarioId: c.evento.organizadorId,
          tipo: TipoNotificacao.DIA_D_CHECKIN_FORNECEDOR,
          titulo: 'Check-in no Dia D',
          mensagem: `${c.perfilFornecedor.nomeComercial} atualizou o status para: ${ROTULOS_ETAPA_DIA_D[dto.etapa]}.`,
          link: `/organizador/eventos/${c.evento.id}/dia-d`,
        });
      } catch (erro) {
        this.logger.warn(`Falha ao notificar organizador sobre check-in no Dia D: ${erro instanceof Error ? erro.message : 'erro'}`);
      }
    }

    return {
      contratacaoId: contratacao.id,
      etapaAtual: contratacao.etapaDiaD,
      rotuloEtapa: contratacao.etapaDiaD ? ROTULOS_ETAPA_DIA_D[contratacao.etapaDiaD] : null,
      atualizadoEm: statusRegistro.criadoEm,
    };
  }
}
