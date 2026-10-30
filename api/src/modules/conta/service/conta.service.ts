import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  AcaoAuditoria,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusEvento,
  StatusOcorrencia,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { verificarSenha } from '../../../shared/utils/senha';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import { ExcluirContaDto } from '../dto/excluir-conta.dto';

@Injectable()
export class ContaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async exportarDados(usuarioId: string) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: {
        id: true,
        nome: true,
        email: true,
        perfil: true,
        criadoEm: true,
        atualizadoEm: true,
        bloqueadoEm: true,
      },
    });

    if (!usuario) {
      throw new NotFoundException('Usuário não encontrado');
    }

    const [perfilFornecedor, eventos, contratacoes, avaliacoes, ocorrencias, favoritos] =
      await Promise.all([
        this.prisma.perfilFornecedor.findUnique({
          where: { usuarioId },
          include: {
            servicos: true,
            fotosPortfolio: true,
            verificacao: true,
            bloqueiosAgenda: true,
          },
        }),
        this.prisma.evento.findMany({
          where: {
            OR: [{ organizadorId: usuarioId }, { membros: { some: { usuarioId } } }],
          },
          select: {
            id: true,
            nome: true,
            tipoEvento: true,
            descricao: true,
            data: true,
            semData: true,
            cidade: true,
            uf: true,
            bairro: true,
            status: true,
            orcamentoTotal: true,
            criadoEm: true,
          },
        }),
        this.prisma.contratacao.findMany({
          where: {
            OR: [
              { evento: { organizadorId: usuarioId } },
              { perfilFornecedor: { usuarioId } },
            ],
          },
          include: {
            pagamentos: true,
          },
        }),
        this.prisma.avaliacao.findMany({
          where: {
            OR: [
              { contratacao: { evento: { organizadorId: usuarioId } } },
              { contratacao: { perfilFornecedor: { usuarioId } } },
            ],
          },
        }),
        this.prisma.ocorrencia.findMany({
          where: {
            OR: [
              { autorId: usuarioId },
              { contratacao: { evento: { organizadorId: usuarioId } } },
              { contratacao: { perfilFornecedor: { usuarioId } } },
            ],
          },
          include: {
            historico: true,
          },
        }),
        this.prisma.favorito.findMany({
          where: { organizadorId: usuarioId },
        }),
      ]);

    await this.auditoria.registrar({
      acao: AcaoAuditoria.DADOS_EXPORTADOS,
      atorId: usuarioId,
      alvoTipo: 'usuario',
      alvoId: usuarioId,
    });

    return {
      exportadoEm: new Date().toISOString(),
      titular: usuario,
      perfilFornecedor,
      eventos,
      contratacoes,
      avaliacoes,
      ocorrencias,
      favoritos,
    };
  }

  async excluirConta(usuarioId: string, dto: ExcluirContaDto) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      include: { perfilFornecedor: true },
    });

    if (!usuario) {
      throw new NotFoundException('Usuário não encontrado');
    }

    const senhaCorreta = await verificarSenha(dto.senha, usuario.senhaHash);
    if (!senhaCorreta) {
      throw new BadRequestException('Senha incorreta para confirmação de exclusão.');
    }

    const contratosAtivos = await this.prisma.contratacao.count({
      where: {
        OR: [
          { evento: { organizadorId: usuarioId } },
          { perfilFornecedor: { usuarioId } },
        ],
        status: {
          in: [StatusContratacao.ATIVA, StatusContratacao.PRE_RESERVADA],
        },
      },
    });

    if (contratosAtivos > 0) {
      throw new BadRequestException(
        'Não é possível excluir a conta enquanto houver contratos ativos ou pré-reservas pendentes.',
      );
    }

    const ocorrenciasPendentes = await this.prisma.ocorrencia.count({
      where: {
        OR: [
          { autorId: usuarioId },
          { contratacao: { evento: { organizadorId: usuarioId } } },
          { contratacao: { perfilFornecedor: { usuarioId } } },
        ],
        status: {
          in: [StatusOcorrencia.ABERTA, StatusOcorrencia.EM_ANALISE],
        },
      },
    });

    if (ocorrenciasPendentes > 0) {
      throw new BadRequestException(
        'Não é possível excluir a conta enquanto houver ocorrências em andamento.',
      );
    }

    const agora = new Date();
    const eventosFuturos = await this.prisma.evento.count({
      where: {
        organizadorId: usuarioId,
        data: { gte: agora },
        status: StatusEvento.ATIVO,
        contratacoes: {
          some: {
            status: { in: [StatusContratacao.ATIVA, StatusContratacao.PRE_RESERVADA] },
          },
        },
      },
    });

    if (eventosFuturos > 0) {
      throw new BadRequestException(
        'Não é possível excluir a conta com eventos futuros contendo contratos ativos.',
      );
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.usuario.update({
        where: { id: usuarioId },
        data: {
          nome: 'Usuário Excluído',
          email: `anonimizado_${usuarioId}@excluido.combina`,
          senhaHash: 'CONTA_EXCLUIDA_IRREVERSIVEL',
          bloqueadoEm: new Date(),
          motivoBloqueio: 'Conta excluída pelo titular (LGPD)',
        },
      });

      if (usuario.perfilFornecedor) {
        await tx.perfilFornecedor.update({
          where: { id: usuario.perfilFornecedor.id },
          data: {
            nomeComercial: 'Fornecedor Inativo',
            descricao: 'Perfil desativado pelo titular.',
            telefone: null,
            statusAprovacao: StatusAprovacaoFornecedor.SUSPENSO,
            disponivelHoje: false,
            verificado: false,
          },
        });
      }
    });

    await this.auditoria.registrar({
      acao: AcaoAuditoria.CONTA_EXCLUIDA,
      atorId: usuarioId,
      alvoTipo: 'usuario',
      alvoId: usuarioId,
      detalhes: { motivo: 'solicitacao_titular_lgpd' },
    });

    return {
      sucesso: true,
      mensagem: 'Conta excluída e dados pessoais anonimizados com sucesso.',
    };
  }
}
