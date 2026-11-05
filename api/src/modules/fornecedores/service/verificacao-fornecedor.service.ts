import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  AcaoAuditoria,
  StatusVerificacao,
  TipoNotificacao,
  type VerificacaoFornecedor,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { validarCnpj } from '../../../shared/utils/cnpj.util';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { DecidirVerificacaoDto } from '../dto/decidir-verificacao.dto';
import { SolicitarVerificacaoDto } from '../dto/solicitar-verificacao.dto';
import { FornecedoresRepository } from '../repository/fornecedores.repository';

@Injectable()
export class VerificacaoFornecedorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fornecedoresRepo: FornecedoresRepository,
    private readonly notificacoes: NotificacoesService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async solicitar(usuarioId: string, dto: SolicitarVerificacaoDto): Promise<VerificacaoFornecedor> {
    if (!validarCnpj(dto.cnpj)) {
      throw new BadRequestException('CNPJ inválido');
    }

    const perfil = await this.fornecedoresRepo.buscarPorUsuarioId(usuarioId);
    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    const fotosValidas = await this.prisma.fotoPortfolio.count({
      where: {
        perfilFornecedorId: perfil.id,
        descricaoAlt: { not: null },
      },
    });

    if (fotosValidas < 3) {
      throw new BadRequestException(
        'São necessárias no mínimo 3 fotos no portfólio com descrição acessível para solicitar o selo Verificado.',
      );
    }

    const razaoSocial = dto.razaoSocial ?? perfil.nomeComercial;
    const telefoneVerificado = dto.telefoneVerificado ?? perfil.telefone ?? 'Não informado';
    const comprovanteEnderecoDescricao =
      dto.comprovanteEnderecoDescricao ?? 'Envio de CNPJ para verificação cadastral';

    return this.prisma.verificacaoFornecedor.upsert({
      where: { perfilFornecedorId: perfil.id },
      update: {
        cnpj: dto.cnpj,
        razaoSocial,
        telefoneVerificado,
        comprovanteEnderecoDescricao,
        status: StatusVerificacao.PENDENTE,
        motivoRejeicao: null,
        analisadoEm: null,
        analisadoPorId: null,
      },
      create: {
        perfilFornecedorId: perfil.id,
        cnpj: dto.cnpj,
        razaoSocial,
        telefoneVerificado,
        comprovanteEnderecoDescricao,
        status: StatusVerificacao.PENDENTE,
      },
    });
  }

  async obterStatus(usuarioId: string) {
    const perfil = await this.fornecedoresRepo.buscarPorUsuarioId(usuarioId);
    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado');
    }

    const [verificacao, fotosValidas] = await Promise.all([
      this.prisma.verificacaoFornecedor.findUnique({
        where: { perfilFornecedorId: perfil.id },
      }),
      this.prisma.fotoPortfolio.count({
        where: {
          perfilFornecedorId: perfil.id,
          descricaoAlt: { not: null },
        },
      }),
    ]);

    return {
      verificado: perfil.verificado,
      fotosValidas,
      verificacao,
    };
  }

  async decidir(verificacaoId: string, adminId: string, dto: DecidirVerificacaoDto): Promise<VerificacaoFornecedor> {
    const verificacao = await this.prisma.verificacaoFornecedor.findUnique({
      where: { id: verificacaoId },
      include: {
        perfilFornecedor: {
          select: {
            id: true,
            usuarioId: true,
          },
        },
      },
    });

    if (!verificacao) {
      throw new NotFoundException('Pedido de verificação não encontrado');
    }

    const aprovado = dto.status === StatusVerificacao.APROVADO;

    const [atualizada] = await this.prisma.$transaction([
      this.prisma.verificacaoFornecedor.update({
        where: { id: verificacaoId },
        data: {
          status: dto.status,
          motivoRejeicao: aprovado ? null : (dto.motivoRejeicao ?? 'Documentação incompleta ou inválida'),
          analisadoPorId: adminId,
          analisadoEm: new Date(),
        },
      }),
      this.prisma.perfilFornecedor.update({
        where: { id: verificacao.perfilFornecedorId },
        data: {
          verificado: aprovado,
        },
      }),
    ]);

    await this.auditoria.registrar({
      acao: AcaoAuditoria.ADMIN_VERIFICACAO_DECIDIDA,
      atorId: adminId,
      alvoTipo: 'verificacao_fornecedor',
      alvoId: verificacaoId,
      detalhes: {
        status: dto.status,
        perfilFornecedorId: verificacao.perfilFornecedorId,
        motivoRejeicao: aprovado ? null : dto.motivoRejeicao,
      },
    });

    await this.notificacoes.notificar({
      usuarioId: verificacao.perfilFornecedor.usuarioId,
      tipo: aprovado ? TipoNotificacao.VERIFICACAO_APROVADA : TipoNotificacao.VERIFICACAO_REJEITADA,
      titulo: aprovado ? 'Selo Verificado aprovado!' : 'Pedido de verificação recusado',
      mensagem: aprovado
        ? 'Parabéns! Sua documentação foi aprovada e seu selo Verificado está ativo.'
        : `Seu pedido de verificação foi recusado. Motivo: ${dto.motivoRejeicao ?? 'Documentação incompleta ou inválida'}`,
      link: '/painel/verificacao',
    });

    return atualizada;
  }
}
