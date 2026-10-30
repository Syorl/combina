import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ModoPagamento,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusEvento,
  StatusPagamento,
  StatusProposta,
  StatusSolicitacao,
  TipoNotificacao,
  TipoPagamento,
  type Proposta,
} from '../../../generated/prisma/client';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import { SELECT_CONTRATACAO, type ContratacaoProjetada } from '../../contratacoes/repository/contratacao.select';
import { SolicitacoesRepository } from '../../solicitacoes/repository/solicitacoes.repository';
import { FornecedoresRepository } from '../../fornecedores/repository/fornecedores.repository';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { CriarPropostaDto } from '../dto/criar-proposta.dto';
import { PropostasRepository } from '../repository/propostas.repository';

@Injectable()
export class PropostasService {
  constructor(
    private readonly propostas: PropostasRepository,
    private readonly solicitacoes: SolicitacoesRepository,
    private readonly fornecedores: FornecedoresRepository,
    private readonly notificacoes: NotificacoesService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async criar(fornecedorUsuarioId: string, solicitacaoId: string, dto: CriarPropostaDto): Promise<Proposta> {
    const solicitacao = await this.solicitacoes.buscarPorIdCompleta(solicitacaoId);
    const perfil = await this.fornecedores.buscarPorUsuarioId(fornecedorUsuarioId);

    if (!solicitacao || !perfil || solicitacao.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Solicitação não encontrada');
    }

    if (perfil.statusAprovacao !== StatusAprovacaoFornecedor.APROVADO) {
      throw new BadRequestException('Fornecedor deve estar aprovado para enviar propostas');
    }

    if (
      solicitacao.status !== StatusSolicitacao.PENDENTE &&
      solicitacao.status !== StatusSolicitacao.RESPONDIDA
    ) {
      throw new BadRequestException(`Não é possível enviar proposta para uma solicitação ${solicitacao.status}`);
    }

    if (solicitacao.evento.status !== StatusEvento.ATIVO || solicitacao.evento.data <= new Date()) {
      throw new BadRequestException('O evento associado deve estar ativo e com data futura');
    }

    const validaAte = new Date(dto.validaAte);
    const agora = new Date();
    if (validaAte <= agora || validaAte > solicitacao.evento.data) {
      throw new BadRequestException(
        'A validade da proposta deve ser futura e anterior ou igual à data do evento',
      );
    }

    return this.propostas.executarTransacao(async (tx) => {
      await this.propostas.substituirEnviadas(solicitacaoId, tx);

      const novaProposta = await this.propostas.criar(
        {
          solicitacaoId,
          valor: dto.valor,
          descricao: dto.descricao,
          validaAte,
          status: StatusProposta.ENVIADA,
        },
        tx,
      );

      await tx.solicitacao.update({
        where: { id: solicitacaoId },
        data: { status: StatusSolicitacao.RESPONDIDA },
      });

      await this.notificacoes.notificar(
        {
          usuarioId: solicitacao.evento.organizadorId,
          tipo: TipoNotificacao.PROPOSTA_RECEBIDA,
          titulo: 'Nova proposta recebida',
          mensagem: `O fornecedor ${perfil.nomeComercial} enviou uma proposta para o evento "${solicitacao.evento.nome}".`,
          link: `/organizador/solicitacoes/${solicitacao.id}`,
        },
        tx,
      );

      return novaProposta;
    });
  }

  async listarPorSolicitacao(usuarioId: string, solicitacaoId: string): Promise<Proposta[]> {
    const solicitacao = await this.solicitacoes.buscarPorIdCompleta(solicitacaoId);
    if (!solicitacao) {
      throw new NotFoundException('Solicitação não encontrada');
    }

    const perfil = await this.fornecedores.buscarPorUsuarioId(usuarioId);
    const ehOrganizador = solicitacao.evento.organizadorId === usuarioId;
    const ehFornecedor = perfil !== null && solicitacao.perfilFornecedorId === perfil.id;

    if (!ehOrganizador && !ehFornecedor) {
      throw new NotFoundException('Solicitação não encontrada');
    }

    return this.propostas.listarPorSolicitacao(solicitacaoId);
  }

  async recusar(organizadorId: string, propostaId: string): Promise<Proposta> {
    const proposta = await this.propostas.buscarPorIdCompleta(propostaId);
    if (!proposta || proposta.solicitacao.evento.organizadorId !== organizadorId) {
      throw new NotFoundException('Proposta não encontrada');
    }

    if (proposta.status !== StatusProposta.ENVIADA) {
      throw new BadRequestException('Apenas propostas com status ENVIADA podem ser recusadas');
    }

    return this.propostas.executarTransacao(async (tx) => {
      const atualizada = await tx.proposta.update({
        where: { id: propostaId },
        data: { status: StatusProposta.RECUSADA },
      });

      await this.notificacoes.notificar(
        {
          usuarioId: proposta.solicitacao.perfilFornecedor.usuarioId,
          tipo: TipoNotificacao.PROPOSTA_RECUSADA,
          titulo: 'Proposta recusada',
          mensagem: `Sua proposta para o evento "${proposta.solicitacao.evento.nome}" foi recusada pelo organizador.`,
          link: `/fornecedor/solicitacoes/${proposta.solicitacaoId}`,
        },
        tx,
      );

      return atualizada;
    });
  }

  async aceitar(organizadorId: string, propostaId: string): Promise<ContratacaoProjetada> {
    const proposta = await this.propostas.buscarPorIdCompleta(propostaId);
    if (!proposta || proposta.solicitacao.evento.organizadorId !== organizadorId) {
      throw new NotFoundException('Proposta não encontrada');
    }

    if (proposta.status !== StatusProposta.ENVIADA) {
      throw new ConflictException('Proposta não está mais disponível para aceite');
    }

    if (proposta.validaAte < new Date()) {
      throw new BadRequestException('Proposta vencida não pode ser aceita');
    }

    if (
      proposta.solicitacao.evento.status !== StatusEvento.ATIVO ||
      proposta.solicitacao.evento.data <= new Date()
    ) {
      throw new BadRequestException('O evento deve estar ativo e com data futura para contratação');
    }

    if (proposta.solicitacao.perfilFornecedor.statusAprovacao !== StatusAprovacaoFornecedor.APROVADO) {
      throw new BadRequestException('O fornecedor deve estar aprovado para contratação');
    }

    return this.propostas.executarTransacao(async (tx) => {
      const atualizacao = await tx.proposta.updateMany({
        where: {
          id: propostaId,
          status: StatusProposta.ENVIADA,
        },
        data: {
          status: StatusProposta.ACEITA,
        },
      });

      if (atualizacao.count !== 1) {
        throw new ConflictException('Proposta já foi aceita ou atualizada por outra requisição');
      }

      await tx.solicitacao.update({
        where: { id: proposta.solicitacaoId },
        data: { status: StatusSolicitacao.CONTRATADA },
      });

      const contratacao = await tx.contratacao.create({
        data: {
          propostaId: proposta.id,
          eventoId: proposta.solicitacao.eventoId,
          perfilFornecedorId: proposta.solicitacao.perfilFornecedorId,
          valor: proposta.valor,
          status: StatusContratacao.ATIVA,
        },
      });

      await tx.pagamento.create({
        data: {
          contratacaoId: contratacao.id,
          tipo: TipoPagamento.PAGAMENTO,
          valor: proposta.valor,
          status: StatusPagamento.PAGO,
          modo: ModoPagamento.SIMULADO,
        },
      });

      await this.notificacoes.notificar(
        {
          usuarioId: proposta.solicitacao.perfilFornecedor.usuarioId,
          tipo: TipoNotificacao.PROPOSTA_ACEITA,
          titulo: 'Proposta aceita',
          mensagem: `Sua proposta para o evento "${proposta.solicitacao.evento.nome}" foi aceita! Contratação gerada.`,
          link: `/fornecedor/contratacoes/${contratacao.id}`,
        },
        tx,
      );

      await this.auditoria.registrarEm(tx, {
        acao: 'PROPOSTA_ACEITA',
        atorId: organizadorId,
        alvoTipo: 'contratacao',
        alvoId: contratacao.id,
        detalhes: { propostaId: proposta.id },
      });

      return tx.contratacao.findUniqueOrThrow({
        where: { id: contratacao.id },
        select: SELECT_CONTRATACAO,
      });
    });
  }
}
