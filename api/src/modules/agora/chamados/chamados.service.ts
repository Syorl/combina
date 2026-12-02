import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import {
  ModoPedidoAgora,
  Prisma,
  StatusAprovacaoFornecedor,
  StatusChamadoAgora,
  StatusPedidoAgora,
  TipoNotificacao,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { AgoraSocketService } from '../socket/agora-socket.service';
import { CriarChamadoDto } from './dto/criar-chamado.dto';

@Injectable()
export class ChamadosService {
  private readonly logger = new Logger(ChamadosService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly socketService: AgoraSocketService,
    private readonly notificacoes?: NotificacoesService,
  ) {}

  /**
   * Cria um chamado aberto (pedido aberto) para 2 a 8 fornecedores abertos.
   */
  async criarChamado(usuarioId: string, dto: CriarChamadoDto) {
    const fornecedorIdsUnicos = Array.from(new Set(dto.fornecedorIds));
    if (fornecedorIdsUnicos.length < 2 || fornecedorIdsUnicos.length > 8) {
      throw new BadRequestException('Selecione entre 2 e 8 fornecedores distintos.');
    }

    const agora = new Date();

    // Valida que todos os fornecedores existem, são aprovados e estão abertos agora
    const fornecedores = await this.prisma.perfilFornecedor.findMany({
      where: {
        id: { in: fornecedorIdsUnicos },
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      },
      include: {
        disponibilidadeAgora: true,
        usuario: { select: { id: true, nome: true } },
      },
    });

    if (fornecedores.length !== fornecedorIdsUnicos.length) {
      throw new BadRequestException('Um ou mais fornecedores selecionados não foram encontrados ou não estão aprovados.');
    }

    const fechados = fornecedores.filter(
      (f) =>
        !f.disponibilidadeAgora ||
        !f.disponibilidadeAgora.aberto ||
        (f.disponibilidadeAgora.abertoAte !== null && f.disponibilidadeAgora.abertoAte <= agora),
    );

    if (fechados.length > 0) {
      throw new BadRequestException(
        `Os seguintes fornecedores não estão abertos no momento: ${fechados.map((f) => f.nomeComercial).join(', ')}`,
      );
    }

    // Validação de bairro se informado
    if (dto.bairroId) {
      const bairro = await this.prisma.bairro.findUnique({
        where: { id: dto.bairroId },
      });
      if (!bairro) {
        throw new BadRequestException('Bairro informado não encontrado.');
      }
    }

    // Prazo de expiração: 10 minutos
    const expiraEm = new Date(agora.getTime() + 10 * 60 * 1000);

    const orcamentoDecimal =
      dto.orcamentoMaximo !== undefined && dto.orcamentoMaximo !== null
        ? new Prisma.Decimal(dto.orcamentoMaximo)
        : null;

    const chamado = await this.prisma.$transaction(async (tx) => {
      const novoChamado = await tx.chamadoAgora.create({
        data: {
          clienteId: usuarioId,
          descricao: dto.texto.trim(),
          categorias: dto.categorias,
          numeroPessoas: dto.numeroPessoas ?? null,
          horarioDesejado: dto.horarioDesejado ?? null,
          bairroId: dto.bairroId ?? null,
          municipioId: dto.municipioId ?? null,
          endereco: dto.endereco?.trim() ?? null,
          orcamentoMaximo: orcamentoDecimal,
          status: StatusChamadoAgora.ABERTO,
          expiraEm,
          respostas: {
            createMany: {
              data: fornecedorIdsUnicos.map((pfId) => ({
                perfilFornecedorId: pfId,
                aceito: false,
                venceu: false,
              })),
            },
          },
        },
        include: {
          respostas: {
            include: {
              perfilFornecedor: {
                select: { id: true, nomeComercial: true, logoUrl: true, usuarioId: true },
              },
            },
          },
        },
      });

      return novoChamado;
    });

    const usuariosDestinatarios = fornecedores.map((f) => f.usuarioId);

    // Notificações in-app
    if (this.notificacoes) {
      for (const f of fornecedores) {
        try {
          await this.notificacoes.notificar({
            usuarioId: f.usuarioId,
            tipo: TipoNotificacao.AGORA_CHAMADO_RECEBIDO,
            titulo: 'Novo chamado aberto perto de você!',
            mensagem: `O cliente pediu "${dto.texto.slice(0, 80)}...". O primeiro que aceitar leva!`,
            link: `/fornecedor/agora/chamados`,
          });
        } catch (err) {
          this.logger.warn(`Falha ao notificar fornecedor ${f.usuarioId} sobre chamado ${chamado.id}: ${err instanceof Error ? err.message : 'erro'}`);
        }
      }
    }

    // Emissão WebSocket
    this.socketService.emitirChamado(
      chamado.id,
      'novo',
      {
        chamadoId: chamado.id,
        descricao: chamado.descricao,
        expiraEm: chamado.expiraEm,
        orcamentoMaximo: chamado.orcamentoMaximo?.toString() ?? null,
      },
      [usuarioId, ...usuariosDestinatarios],
    );

    return chamado;
  }

  /**
   * Busca um chamado pelo ID com verificação de permissão (IDOR).
   */
  async buscarChamadoPorId(usuarioId: string, chamadoId: string) {
    const chamado = await this.prisma.chamadoAgora.findUnique({
      where: { id: chamadoId },
      include: {
        cliente: { select: { id: true, nome: true } },
        bairro: { select: { id: true, nome: true, municipio: { select: { nome: true, uf: true } } } },
        respostas: {
          include: {
            perfilFornecedor: {
              select: {
                id: true,
                nomeComercial: true,
                logoUrl: true,
                usuarioId: true,
              },
            },
          },
        },
        pedidosGerados: {
          select: {
            id: true,
            status: true,
            total: true,
            perfilFornecedorId: true,
          },
        },
      },
    });

    if (!chamado) {
      throw new NotFoundException('Chamado não encontrado.');
    }

    const agora = new Date();

    // Verificação preguiçosa de expiração
    if (chamado.status === StatusChamadoAgora.ABERTO && chamado.expiraEm < agora) {
      await this.prisma.chamadoAgora.update({
        where: { id: chamado.id },
        data: { status: StatusChamadoAgora.EXPIRADO },
      });
      chamado.status = StatusChamadoAgora.EXPIRADO;
    }

    const ehCliente = chamado.clienteId === usuarioId;
    const fornecedorDoUsuario = chamado.respostas.find(
      (r) => r.perfilFornecedor.usuarioId === usuarioId,
    );

    if (!ehCliente && !fornecedorDoUsuario) {
      throw new NotFoundException('Chamado não encontrado.');
    }

    // Nunca devolve o id de usuário (conta) dos fornecedores: a tela só precisa do perfil da loja.
    const semUsuario = (respostas: typeof chamado.respostas) =>
      respostas.map((r) => ({ ...r, perfilFornecedor: { id: r.perfilFornecedor.id, nomeComercial: r.perfilFornecedor.nomeComercial, logoUrl: r.perfilFornecedor.logoUrl } }));

    // Fornecedor: vê só a própria resposta (não vaza concorrentes) e só o pedido gerado para a própria loja.
    if (!ehCliente && fornecedorDoUsuario) {
      const meuPerfilId = fornecedorDoUsuario.perfilFornecedorId;
      return {
        ...chamado,
        respostas: semUsuario(chamado.respostas.filter((r) => r.perfilFornecedor.usuarioId === usuarioId)),
        pedidosGerados: chamado.pedidosGerados.filter((p) => p.perfilFornecedorId === meuPerfilId),
        outrosParticipantesTotal: chamado.respostas.length,
      };
    }

    return { ...chamado, respostas: semUsuario(chamado.respostas) };
  }

  /**
   * Cancela um chamado aberto pelo cliente.
   */
  async cancelarChamado(usuarioId: string, chamadoId: string) {
    const chamado = await this.prisma.chamadoAgora.findUnique({
      where: { id: chamadoId },
      include: {
        respostas: {
          include: {
            perfilFornecedor: { select: { usuarioId: true } },
          },
        },
      },
    });

    if (!chamado || chamado.clienteId !== usuarioId) {
      throw new NotFoundException('Chamado não encontrado.');
    }

    if (chamado.status !== StatusChamadoAgora.ABERTO) {
      throw new BadRequestException('Apenas chamados abertos podem ser cancelados.');
    }

    const atualizado = await this.prisma.chamadoAgora.update({
      where: { id: chamadoId },
      data: { status: StatusChamadoAgora.CANCELADO },
    });

    const fornecedoresUsuarios = chamado.respostas.map((r) => r.perfilFornecedor.usuarioId);

    this.socketService.emitirChamado(
      chamadoId,
      'cancelado',
      { chamadoId, motivo: 'Cancelado pelo cliente' },
      [usuarioId, ...fornecedoresUsuarios],
    );

    return atualizado;
  }

  /**
   * Lista os chamados recebidos pelo fornecedor logado.
   */
  async listarChamadosFornecedor(usuarioId: string) {
    const perfil = await this.prisma.perfilFornecedor.findUnique({
      where: { usuarioId },
    });

    if (!perfil) {
      throw new ForbiddenException('Apenas fornecedores podem acessar esta lista.');
    }

    const agora = new Date();

    const respostas = await this.prisma.respostaChamadoAgora.findMany({
      where: { perfilFornecedorId: perfil.id },
      include: {
        chamado: {
          include: {
            cliente: { select: { id: true, nome: true } },
            bairro: { select: { id: true, nome: true } },
          },
        },
      },
      orderBy: { criadoEm: 'desc' },
      take: 50,
    });

    // Checagem preguiçosa de expiração
    for (const r of respostas) {
      if (r.chamado.status === StatusChamadoAgora.ABERTO && r.chamado.expiraEm < agora) {
        r.chamado.status = StatusChamadoAgora.EXPIRADO;
        void this.prisma.chamadoAgora.update({
          where: { id: r.chamado.id },
          data: { status: StatusChamadoAgora.EXPIRADO },
        });
      }
    }

    return respostas;
  }

  /**
   * Resposta do fornecedor: "aceito por R$ X".
   * A PRIMEIRA aceitação dentro do orçamento fecha o chamado em transação com lock atômico.
   * Cria o PedidoAgora ACEITO com item livre e avisa os demais.
   */
  async responderChamado(usuarioId: string, chamadoId: string, valor: number) {
    const perfil = await this.prisma.perfilFornecedor.findUnique({
      where: { usuarioId },
    });

    if (!perfil) {
      throw new ForbiddenException('Apenas fornecedores podem responder chamados.');
    }

    const chamado = await this.prisma.chamadoAgora.findUnique({
      where: { id: chamadoId },
      include: {
        respostas: {
          include: {
            perfilFornecedor: { select: { id: true, usuarioId: true, nomeComercial: true } },
          },
        },
      },
    });

    if (!chamado) {
      throw new NotFoundException('Chamado não encontrado.');
    }

    const respostaDesteFornecedor = chamado.respostas.find(
      (r) => r.perfilFornecedorId === perfil.id,
    );

    if (!respostaDesteFornecedor) {
      throw new ForbiddenException('Este fornecedor não foi convidado para este chamado.');
    }

    const agora = new Date();

    // Verificação de expiração
    if (chamado.status === StatusChamadoAgora.EXPIRADO || chamado.expiraEm < agora) {
      if (chamado.status === StatusChamadoAgora.ABERTO) {
        await this.prisma.chamadoAgora.update({
          where: { id: chamadoId },
          data: { status: StatusChamadoAgora.EXPIRADO },
        });
      }
      throw new BadRequestException('Este chamado já expirou (prazo de 10 minutos).');
    }

    if (chamado.status !== StatusChamadoAgora.ABERTO) {
      throw new ConflictException('Este chamado já foi atendido por outro fornecedor ou cancelado.');
    }

    // Verifica orçamento máximo se o cliente tiver estipulado
    if (chamado.orcamentoMaximo !== null && valor > Number(chamado.orcamentoMaximo)) {
      throw new BadRequestException(
        `O valor de R$ ${valor.toFixed(2)} excede o orçamento máximo de R$ ${Number(chamado.orcamentoMaximo).toFixed(2)}.`,
      );
    }

    const valorDecimal = new Prisma.Decimal(valor);

    // Executa em transação com lock atômico usando updateMany com filtro de status ABERTO.
    // Apenas a PRIMEIRA transação que atualizar o registro com status ABERTO terá count === 1.
    const resultado = await this.prisma.$transaction(async (tx) => {
      const updateResult = await tx.chamadoAgora.updateMany({
        where: {
          id: chamadoId,
          status: StatusChamadoAgora.ABERTO,
        },
        data: {
          status: StatusChamadoAgora.ATENDIDO,
          fornecedorVencedorId: perfil.id,
        },
      });

      if (updateResult.count === 0) {
        throw new ConflictException('Este chamado já foi atendido por outro fornecedor.');
      }

      // Atualiza a resposta do vencedor
      await tx.respostaChamadoAgora.update({
        where: {
          chamadoId_perfilFornecedorId: {
            chamadoId,
            perfilFornecedorId: perfil.id,
          },
        },
        data: {
          valor: valorDecimal,
          aceito: true,
          venceu: true,
          respondidoEm: new Date(),
        },
      });

      // Cria o PedidoAgora ACEITO com item livre
      const pedido = await tx.pedidoAgora.create({
        data: {
          clienteId: chamado.clienteId,
          perfilFornecedorId: perfil.id,
          chamadoOrigemId: chamado.id,
          modo: ModoPedidoAgora.ENTREGA,
          status: StatusPedidoAgora.ACEITO,
          endereco: chamado.endereco,
          bairroId: chamado.bairroId,
          municipioId: chamado.municipioId,
          horarioDesejado: chamado.horarioDesejado,
          numeroPessoas: chamado.numeroPessoas,
          observacao: chamado.descricao,
          subtotal: valorDecimal,
          taxaEntrega: new Prisma.Decimal(0),
          total: valorDecimal,
          itens: {
            create: {
              nome: `Atendimento: ${chamado.descricao.slice(0, 80)}`,
              quantidade: 1,
              precoUnitario: valorDecimal,
              subtotal: valorDecimal,
              observacao: 'Pedido gerado automaticamente pelo Chamado Aberto',
            },
          },
          historico: {
            create: {
              statusNovo: StatusPedidoAgora.ACEITO,
              autorId: usuarioId,
              motivo: 'Chamado aceito pelo primeiro fornecedor concorrente',
            },
          },
        },
        include: {
          itens: true,
        },
      });

      return { pedidoId: pedido.id, valor: valorDecimal.toFixed(2) };
    });

    // Notificações e sockets pós-vitória
    const outrosFornecedoresUsuarios = chamado.respostas
      .filter((r) => r.perfilFornecedorId !== perfil.id)
      .map((r) => r.perfilFornecedor.usuarioId);

    if (this.notificacoes) {
      // Notifica o cliente que o chamado foi atendido
      try {
        await this.notificacoes.notificar({
          usuarioId: chamado.clienteId,
          tipo: TipoNotificacao.AGORA_CHAMADO_ATENDIDO,
          titulo: 'Seu chamado foi atendido!',
          mensagem: `${perfil.nomeComercial} aceitou seu chamado por R$ ${resultado.valor}. O pedido já foi iniciado!`,
          link: `/agora/pedidos/${resultado.pedidoId}`,
        });
      } catch (err) {
        this.logger.warn(`Falha ao notificar atendimento do chamado ${chamadoId}: ${err instanceof Error ? err.message : 'erro'}`);
      }
    }

    // Emite socket agora:chamado (atendido)
    this.socketService.emitirChamado(
      chamadoId,
      'atendido',
      {
        chamadoId,
        vencedorId: perfil.id,
        vencedorNome: perfil.nomeComercial,
        pedidoId: resultado.pedidoId,
        valor: resultado.valor,
      },
      [chamado.clienteId, usuarioId, ...outrosFornecedoresUsuarios],
    );

    // Emite socket agora:pedido (criado e aceito)
    this.socketService.emitirPedido(
      resultado.pedidoId,
      'aceito',
      {
        pedidoId: resultado.pedidoId,
        status: StatusPedidoAgora.ACEITO,
        fornecedorId: perfil.id,
        clienteId: chamado.clienteId,
        total: resultado.valor,
      },
      [chamado.clienteId, usuarioId],
    );

    return {
      sucesso: true,
      mensagem: 'Você aceitou o chamado primeiro e venceu o atendimento!',
      pedidoId: resultado.pedidoId,
      status: StatusChamadoAgora.ATENDIDO,
    };
  }

  /**
   * Cron a cada minuto para expirar chamados sem resposta em 10 minutos.
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async expirarChamadosVencidos() {
    const agora = new Date();
    try {
      const vencidos = await this.prisma.chamadoAgora.findMany({
        where: {
          status: StatusChamadoAgora.ABERTO,
          expiraEm: { lt: agora },
        },
        select: { id: true, clienteId: true },
      });

      if (vencidos.length === 0) return;

      const ids = vencidos.map((c) => c.id);
      await this.prisma.chamadoAgora.updateMany({
        where: { id: { in: ids } },
        data: { status: StatusChamadoAgora.EXPIRADO },
      });

      for (const c of vencidos) {
        this.socketService.emitirChamado(
          c.id,
          'expirado',
          { chamadoId: c.id, motivo: 'Prazo de 10 minutos esgotado' },
          [c.clienteId],
        );
      }
    } catch (err) {
      this.logger.warn(`Erro no cron de expiração de chamados: ${err instanceof Error ? err.message : 'erro'}`);
    }
  }
}
