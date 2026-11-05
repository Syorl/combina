import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import {
  AcaoAuditoria,
  Prisma,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusEvento,
  StatusOcorrencia,
  StatusPedidoLgpd,
  TipoNotificacao,
  TipoPedidoLgpd,
} from '../../../generated/prisma/client';
import { AdminLgpdService } from '../../admin/service/admin-lgpd.service';
import { ArmazenamentoAnexosService } from '../../chat/service/armazenamento-anexos.service';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { mascararIp } from '../../../shared/utils/dispositivo';
import { verificarSenha } from '../../../shared/utils/senha';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import { AtualizarPerfilDto } from '../dto/atualizar-perfil.dto';
import { ItemPreferenciaNotificacaoDto } from '../dto/atualizar-preferencias-notificacao.dto';
import { ExcluirContaDto } from '../dto/excluir-conta.dto';
import { FiltroRecibosDto } from '../dto/filtro-recibos.dto';
import { VERSAO_TERMOS_ATUAL } from '../../../config/termos.config';

export const TIPOS_CRITICOS_EMAIL = new Set<TipoNotificacao>([
  TipoNotificacao.SINAL_PAGO,
  TipoNotificacao.SALDO_A_VENCER,
  TipoNotificacao.SALDO_PAGO,
  TipoNotificacao.REPASSE_LIBERADO,
  TipoNotificacao.CREDITO_RECEBIDO,
  TipoNotificacao.PRE_RESERVA_EXPIRADA,
  TipoNotificacao.CONTRATACAO_CANCELADA,
  TipoNotificacao.SOLICITACAO_CANCELADA,
  TipoNotificacao.SOLICITACAO_RECUSADA,
  TipoNotificacao.PROPOSTA_RECUSADA,
  TipoNotificacao.OCORRENCIA_ABERTA,
  TipoNotificacao.OCORRENCIA_RESPONDIDA,
  TipoNotificacao.OCORRENCIA_DECIDIDA,
  TipoNotificacao.FORNECEDOR_SUSPENSO,
  TipoNotificacao.FORNECEDOR_REJEITADO,
  TipoNotificacao.FORNECEDOR_APROVADO,
  TipoNotificacao.VERIFICACAO_APROVADA,
  TipoNotificacao.VERIFICACAO_REJEITADA,
]);

export const TIPOS_SEGURANCA_OBRIGATORIOS = new Set<TipoNotificacao>([
  TipoNotificacao.FORNECEDOR_SUSPENSO,
  TipoNotificacao.FORNECEDOR_REJEITADO,
  TipoNotificacao.VERIFICACAO_REJEITADA,
]);

@Injectable()
export class ContaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
    @Optional() private readonly lgpdService?: AdminLgpdService,
    @Optional() private readonly armazenamentoAnexos?: ArmazenamentoAnexosService,
  ) {}

  async obterPerfil(usuarioId: string) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
      select: {
        id: true,
        nome: true,
        email: true,
        perfil: true,
        telefone: true,
        bio: true,
        fotoUrl: true,
        criadoEm: true,
        aceiteTermosVersao: true,
        aceiteTermosEm: true,
      },
    });

    if (!usuario) {
      throw new NotFoundException('Usuário não encontrado');
    }

    return {
      ...usuario,
      precisaAceitarTermos: usuario.aceiteTermosVersao !== VERSAO_TERMOS_ATUAL,
    };
  }

  async aceitarTermos(usuarioId: string, versao?: string) {
    const versaoParaGravar = versao?.trim() || VERSAO_TERMOS_ATUAL;

    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
    });

    if (!usuario) {
      throw new NotFoundException('Usuário não encontrado');
    }

    const agora = new Date();
    const atualizado = await this.prisma.usuario.update({
      where: { id: usuarioId },
      data: {
        aceiteTermosVersao: versaoParaGravar,
        aceiteTermosEm: agora,
      },
      select: {
        id: true,
        nome: true,
        email: true,
        perfil: true,
        aceiteTermosVersao: true,
        aceiteTermosEm: true,
      },
    });

    return {
      ...atualizado,
      precisaAceitarTermos: atualizado.aceiteTermosVersao !== VERSAO_TERMOS_ATUAL,
    };
  }

  async atualizarPerfil(usuarioId: string, dto: AtualizarPerfilDto) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: usuarioId },
    });

    if (!usuario) {
      throw new NotFoundException('Usuário não encontrado');
    }

    const data: { nome?: string; telefone?: string | null; bio?: string | null } = {};
    if (dto.nome !== undefined) data.nome = dto.nome.trim();
    if (dto.telefone !== undefined) data.telefone = dto.telefone?.trim() || null;
    if (dto.bio !== undefined) data.bio = dto.bio?.trim() || null;

    return this.prisma.usuario.update({
      where: { id: usuarioId },
      data,
      select: {
        id: true,
        nome: true,
        email: true,
        perfil: true,
        telefone: true,
        bio: true,
        fotoUrl: true,
        criadoEm: true,
        atualizadoEm: true,
      },
    });
  }

  async obterPreferenciasNotificacao(usuarioId: string) {
    const salvas = await this.prisma.preferenciaNotificacao.findMany({
      where: { usuarioId },
    });

    const mapaSalvas = new Map(salvas.map((p) => [p.tipo, p]));
    const todosTipos = Object.values(TipoNotificacao);

    return todosTipos.map((tipo) => {
      const ehSeguranca = TIPOS_SEGURANCA_OBRIGATORIOS.has(tipo);
      const salva = mapaSalvas.get(tipo);

      let plataforma = true;
      let email = TIPOS_CRITICOS_EMAIL.has(tipo);
      let push = true;

      if (salva) {
        plataforma = salva.plataforma;
        email = salva.email;
        push = salva.push;
      }

      if (ehSeguranca) {
        plataforma = true;
        email = true;
        push = true;
      }

      return {
        tipo,
        plataforma,
        email,
        push,
        obrigatorio: ehSeguranca,
      };
    });
  }

  async atualizarPreferenciasNotificacao(
    usuarioId: string,
    preferencias: ItemPreferenciaNotificacaoDto[],
  ) {
    for (const item of preferencias) {
      const ehSeguranca = TIPOS_SEGURANCA_OBRIGATORIOS.has(item.tipo);
      const plataforma = ehSeguranca ? true : item.plataforma;
      const email = ehSeguranca ? true : item.email;
      const push = ehSeguranca ? true : (item.push ?? true);

      await this.prisma.preferenciaNotificacao.upsert({
        where: {
          usuarioId_tipo: {
            usuarioId,
            tipo: item.tipo,
          },
        },
        create: {
          usuarioId,
          tipo: item.tipo,
          plataforma,
          email,
          push,
        },
        update: {
          plataforma,
          email,
          push,
        },
      });
    }

    return this.obterPreferenciasNotificacao(usuarioId);
  }

  async listarRecibos(usuarioId: string, filtro: FiltroRecibosDto) {
    const pagina = filtro.pagina ?? 1;
    const porPagina = filtro.porPagina ?? 20;
    const skip = (pagina - 1) * porPagina;

    const where: Prisma.PagamentoWhereInput = {
      contratacao: {
        evento: {
          organizadorId: usuarioId,
        },
      },
      recibo: { not: null },
    };

    const [pagamentos, total] = await Promise.all([
      this.prisma.pagamento.findMany({
        where,
        skip,
        take: porPagina,
        orderBy: { criadoEm: 'desc' },
        include: {
          contratacao: {
            include: {
              evento: {
                select: { id: true, nome: true, data: true },
              },
              perfilFornecedor: {
                select: { id: true, nomeComercial: true },
              },
            },
          },
        },
      }),
      this.prisma.pagamento.count({ where }),
    ]);

    const dados = pagamentos.map((p) => ({
      id: p.id,
      recibo: p.recibo,
      tipo: p.tipo,
      valor: Number(p.valor).toFixed(2),
      status: p.status,
      modo: p.modo,
      forma: p.forma,
      criadoEm: p.criadoEm,
      contratacao: {
        id: p.contratacao.id,
        evento: p.contratacao.evento,
        fornecedor: p.contratacao.perfilFornecedor,
      },
    }));

    return {
      dados,
      total,
      pagina,
      porPagina,
      totalPaginas: Math.ceil(total / porPagina) || 1,
    };
  }

  async obterCreditos(usuarioId: string) {
    const agora = new Date();
    const creditos = await this.prisma.creditoOrganizador.findMany({
      where: { organizadorId: usuarioId },
      orderBy: { criadoEm: 'desc' },
      include: {
        contratacaoOrigem: {
          select: {
            id: true,
            evento: { select: { id: true, nome: true } },
          },
        },
      },
    });

    const saldoTotal = creditos
      .filter((c) => Number(c.saldo) > 0 && c.expiraEm > agora)
      .reduce((acc, c) => acc + Number(c.saldo), 0);

    const creditosFormatados = creditos.map((c) => ({
      id: c.id,
      valor: Number(c.valor),
      saldo: Number(c.saldo),
      expiraEm: c.expiraEm,
      usadoEm: c.usadoEm,
      criadoEm: c.criadoEm,
      expirado: c.expiraEm <= agora,
      eventoOrigemNome: c.contratacaoOrigem?.evento?.nome ?? null,
    }));

    return {
      saldoTotal: saldoTotal.toFixed(2),
      saldoAtivo: Number(saldoTotal.toFixed(2)),
      creditos: creditosFormatados,
      historico: creditosFormatados,
    };
  }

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

    if (this.lgpdService) {
      await this.lgpdService.registrarPedido(
        usuarioId,
        TipoPedidoLgpd.EXPORTACAO,
        StatusPedidoLgpd.CONCLUIDO,
      );
    }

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

    const anexosChat = await this.prisma.anexoMensagem.findMany({
      where: { mensagem: { autorId: usuarioId } },
      select: { arquivo: true, miniatura: true },
    });
    if (anexosChat.length > 0) {
      const nomes = anexosChat.flatMap((a) => (a.miniatura ? [a.arquivo, a.miniatura] : [a.arquivo]));
      const arm = this.armazenamentoAnexos ?? new ArmazenamentoAnexosService();
      await arm.apagar(...nomes);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.anexoMensagem.deleteMany({
        where: { mensagem: { autorId: usuarioId } },
      });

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

    if (this.lgpdService) {
      await this.lgpdService.registrarPedido(
        usuarioId,
        TipoPedidoLgpd.EXCLUSAO,
        StatusPedidoLgpd.CONCLUIDO,
        { motivo: 'solicitacao_titular_lgpd' },
      );
    }

    return {
      sucesso: true,
      mensagem: 'Conta excluída e dados pessoais anonimizados com sucesso.',
    };
  }

  /** Sessões do próprio usuário (as 20 mais recentes), marcando a atual. Nada de token: só aparelho, IP mascarado e datas. */
  async listarSessoes(usuarioId: string, sessaoAtualId?: string) {
    const sessoes = await this.prisma.sessaoUsuario.findMany({
      where: { usuarioId },
      orderBy: { ultimaAtividadeEm: 'desc' },
      take: 20,
      select: { id: true, dispositivo: true, ipMascarado: true, criadoEm: true, ultimaAtividadeEm: true, revogadaEm: true },
    });
    return sessoes.map((s) => ({ ...s, atual: s.id === sessaoAtualId, ativa: !s.revogadaEm }));
  }

  /** Encerra uma sessão do próprio usuário. Sessão de outra pessoa ou inexistente = 404 (não revela que existe). */
  async encerrarSessao(usuarioId: string, sessaoId: string): Promise<void> {
    const sessao = await this.prisma.sessaoUsuario.findFirst({ where: { id: sessaoId, usuarioId } });
    if (!sessao) {
      throw new NotFoundException('Sessão não encontrada');
    }
    if (!sessao.revogadaEm) {
      await this.prisma.sessaoUsuario.update({ where: { id: sessaoId }, data: { revogadaEm: new Date() } });
      await this.auditoria.registrar({ acao: AcaoAuditoria.SESSAO_ENCERRADA, atorId: usuarioId, alvoTipo: 'sessao', alvoId: sessaoId });
    }
  }

  /** Encerra todas as sessões abertas, menos a atual. */
  async encerrarOutrasSessoes(usuarioId: string, sessaoAtualId?: string): Promise<{ encerradas: number }> {
    const r = await this.prisma.sessaoUsuario.updateMany({
      where: { usuarioId, revogadaEm: null, ...(sessaoAtualId ? { id: { not: sessaoAtualId } } : {}) },
      data: { revogadaEm: new Date() },
    });
    if (r.count > 0) {
      await this.auditoria.registrar({ acao: AcaoAuditoria.SESSAO_ENCERRADA, atorId: usuarioId, alvoTipo: 'sessao', detalhes: { quantidade: r.count } });
    }
    return { encerradas: r.count };
  }

  /** Histórico de acessos do próprio usuário (entradas, tentativas que falharam, trocas de senha e e-mail), a partir da auditoria. */
  async listarAcessos(usuarioId: string) {
    const registros = await this.prisma.registroAuditoria.findMany({
      where: {
        atorId: usuarioId,
        acao: { in: [AcaoAuditoria.LOGIN_OK, AcaoAuditoria.LOGIN_FALHA, AcaoAuditoria.SENHA_ALTERADA, AcaoAuditoria.EMAIL_ALTERADO, AcaoAuditoria.SESSAO_ENCERRADA] },
      },
      orderBy: { criadoEm: 'desc' },
      take: 20,
      select: { id: true, acao: true, ip: true, criadoEm: true },
    });
    return registros.map((r) => ({ id: r.id, acao: r.acao, criadoEm: r.criadoEm, ipMascarado: mascararIp(r.ip ?? undefined) }));
  }
}
