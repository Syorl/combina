import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  PerfilUsuario,
  Prisma,
  StatusAprovacaoFornecedor,
  StatusPedidoAgora,
} from '../../../generated/prisma/client';
import {
  ReputacaoRepository,
  type ResumoNotaSimples,
} from '../../avaliacoes/repository/reputacao.repository';
import { protegerPedido } from '../util/privacidade-pedido';
import { AtualizarDisponibilidadeDto } from '../dto/disponibilidade.dto';
import { AtualizarItemAgoraDto, CriarItemAgoraDto } from '../dto/item-agora.dto';
import { CancelarPedidoAgoraDto, RecusarPedidoAgoraDto } from '../dto/pedido-agora.dto';
import { AgoraRepository, STATUS_EM_ANDAMENTO } from '../repository/agora.repository';
import { AgoraEventosService } from './agora-eventos.service';
import { ArmazenamentoAgoraService } from './armazenamento-agora.service';

@Injectable()
export class AgoraFornecedorService {
  constructor(
    private readonly repo: AgoraRepository,
    private readonly eventos: AgoraEventosService,
    private readonly armazenamento: ArmazenamentoAgoraService,
    @Optional() private readonly reputacao?: ReputacaoRepository,
  ) {}

  private async obterPerfilFornecedorOuFalhar(usuarioId: string) {
    const perfil = await this.repo.buscarPerfilPorUsuarioId(usuarioId);
    if (!perfil) {
      throw new NotFoundException('Perfil de fornecedor não encontrado.');
    }
    return perfil;
  }

  // ---------------------------------------------------------------------------
  // Disponibilidade
  // ---------------------------------------------------------------------------

  async obterDisponibilidade(usuarioId: string) {
    const perfil = await this.obterPerfilFornecedorOuFalhar(usuarioId);
    const disp = await this.repo.buscarDisponibilidade(perfil.id);
    if (!disp) {
      return {
        aberto: false,
        abertoAte: null,
        raioKm: 10,
        capacidadePedidosSimultaneos: 5,
        entrega: true,
        retirada: true,
        taxaEntrega: '0.00',
        pedidoMinimo: null,
      };
    }
    return {
      aberto: disp.aberto,
      abertoAte: disp.abertoAte,
      raioKm: disp.raioKm,
      capacidadePedidosSimultaneos: disp.capacidadePedidosSimultaneos,
      entrega: disp.entrega,
      retirada: disp.retirada,
      taxaEntrega: disp.taxaEntrega.toFixed(2),
      pedidoMinimo: disp.pedidoMinimo ? disp.pedidoMinimo.toFixed(2) : null,
    };
  }

  async atualizarDisponibilidade(usuarioId: string, dto: AtualizarDisponibilidadeDto) {
    const perfil = await this.obterPerfilFornecedorOuFalhar(usuarioId);

    if (dto.aberto && perfil.statusAprovacao !== StatusAprovacaoFornecedor.APROVADO) {
      throw new ForbiddenException(
        'Apenas fornecedores com perfil aprovado podem ativar o modo aberto no Combina Agora.',
      );
    }

    const salvo = await this.repo.salvarDisponibilidade(perfil.id, {
      aberto: dto.aberto,
      abertoAte: dto.abertoAte ? new Date(dto.abertoAte) : null,
      raioKm: dto.raioKm,
      capacidadePedidosSimultaneos: dto.capacidadePedidosSimultaneos,
      entrega: dto.entrega,
      retirada: dto.retirada,
      taxaEntrega: new Prisma.Decimal(dto.taxaEntrega),
      pedidoMinimo: dto.pedidoMinimo !== undefined && dto.pedidoMinimo !== null
        ? new Prisma.Decimal(dto.pedidoMinimo)
        : null,
    });

    return {
      aberto: salvo.aberto,
      abertoAte: salvo.abertoAte,
      raioKm: salvo.raioKm,
      capacidadePedidosSimultaneos: salvo.capacidadePedidosSimultaneos,
      entrega: salvo.entrega,
      retirada: salvo.retirada,
      taxaEntrega: salvo.taxaEntrega.toFixed(2),
      pedidoMinimo: salvo.pedidoMinimo ? salvo.pedidoMinimo.toFixed(2) : null,
    };
  }

  // ---------------------------------------------------------------------------
  // Itens
  // ---------------------------------------------------------------------------

  async listarItens(usuarioId: string) {
    const perfil = await this.obterPerfilFornecedorOuFalhar(usuarioId);
    const itens = await this.repo.listarItensDoFornecedor(perfil.id);
    return itens.map((i) => ({
      ...i,
      preco: i.preco.toFixed(2),
    }));
  }

  async criarItem(usuarioId: string, dto: CriarItemAgoraDto) {
    const perfil = await this.obterPerfilFornecedorOuFalhar(usuarioId);

    const item = await this.repo.criarItem({
      perfilFornecedorId: perfil.id,
      nome: dto.nome,
      descricao: dto.descricao,
      preco: new Prisma.Decimal(dto.preco),
      unidade: dto.unidade ?? 'un',
      fotoUrl: dto.fotoUrl,
      categoria: dto.categoria,
      tipo: dto.tipo ?? 'PRODUTO',
      tempoPreparoMin: dto.tempoPreparoMin ?? 30,
      estoqueDia: dto.estoqueDia,
      horarios: dto.horarios ?? [],
      vagasPorHorario: dto.vagasPorHorario,
      ativo: dto.ativo ?? true,
    });

    return {
      ...item,
      preco: item.preco.toFixed(2),
    };
  }

  async atualizarItem(usuarioId: string, itemId: string, dto: AtualizarItemAgoraDto) {
    const perfil = await this.obterPerfilFornecedorOuFalhar(usuarioId);
    const item = await this.repo.buscarItemPorId(itemId);

    if (!item || item.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Item não encontrado.');
    }

    const data: Prisma.ItemAgoraUpdateInput = {};
    if (dto.nome !== undefined) data.nome = dto.nome;
    if (dto.descricao !== undefined) data.descricao = dto.descricao;
    if (dto.preco !== undefined) data.preco = new Prisma.Decimal(dto.preco);
    if (dto.unidade !== undefined) data.unidade = dto.unidade;
    if (dto.fotoUrl !== undefined) data.fotoUrl = dto.fotoUrl;
    if (dto.categoria !== undefined) data.categoria = dto.categoria;
    if (dto.tipo !== undefined) data.tipo = dto.tipo;
    if (dto.tempoPreparoMin !== undefined) data.tempoPreparoMin = dto.tempoPreparoMin;
    if (dto.estoqueDia !== undefined) data.estoqueDia = dto.estoqueDia;
    if (dto.horarios !== undefined) data.horarios = dto.horarios;
    if (dto.vagasPorHorario !== undefined) data.vagasPorHorario = dto.vagasPorHorario;
    if (dto.ativo !== undefined) data.ativo = dto.ativo;

    const atualizado = await this.repo.atualizarItem(itemId, data);
    return {
      ...atualizado,
      preco: atualizado.preco.toFixed(2),
    };
  }

  async excluirItem(usuarioId: string, itemId: string) {
    const perfil = await this.obterPerfilFornecedorOuFalhar(usuarioId);
    const item = await this.repo.buscarItemPorId(itemId);

    if (!item || item.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Item não encontrado.');
    }

    const excluido = await this.repo.excluirItemSePossivel(itemId);
    return { ok: true, excluido, desativado: !excluido };
  }

  async salvarFotoItem(usuarioId: string, itemId: string, buffer: Buffer) {
    const perfil = await this.obterPerfilFornecedorOuFalhar(usuarioId);
    const item = await this.repo.buscarItemPorId(itemId);

    if (!item || item.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Item não encontrado.');
    }

    const { url } = await this.armazenamento.processarESalvarFoto(buffer);
    const atualizado = await this.repo.atualizarItem(itemId, { fotoUrl: url });

    return {
      ok: true,
      fotoUrl: atualizado.fotoUrl,
    };
  }

  // ---------------------------------------------------------------------------
  // Pedidos
  // ---------------------------------------------------------------------------

  async listarPedidos(usuarioId: string, status?: StatusPedidoAgora) {
    const perfil = await this.obterPerfilFornecedorOuFalhar(usuarioId);
    const pedidos = await this.repo.listarPedidosDoFornecedor(perfil.id, status);

    const resumosClientes = this.reputacao
      ? await this.reputacao.obterResumosClientesEmLote(pedidos.map((p) => p.clienteId))
      : null;

    const agora = new Date();
    const formatados = [];

    for (const pedido of pedidos) {
      const rep = resumosClientes?.get(pedido.clienteId);
      // Checagem preguiçosa de expiração
      if (pedido.status === StatusPedidoAgora.AGUARDANDO && pedido.expiraEm && pedido.expiraEm <= agora) {
        const expirado = await this.repo.expirarPedido(pedido.id);
        this.eventos.emitirPedidoAtualizado({
          pedidoId: pedido.id,
          status: StatusPedidoAgora.EXPIRADO,
          clienteId: expirado.clienteId,
          fornecedorUsuarioId: usuarioId,
          total: expirado.total.toFixed(2),
        });
        formatados.push(this.formatarPedido(expirado, rep));
      } else {
        formatados.push(this.formatarPedido(pedido, rep));
      }
    }

    return formatados;
  }

  async buscarPedidoPorId(usuarioId: string, pedidoId: string) {
    const perfil = await this.obterPerfilFornecedorOuFalhar(usuarioId);
    const pedido = await this.repo.buscarPedidoPorId(pedidoId);

    if (!pedido || pedido.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Pedido não encontrado.');
    }

    const rep = this.reputacao
      ? (await this.reputacao.obterResumosClientesEmLote([pedido.clienteId])).get(pedido.clienteId)
      : undefined;

    return this.formatarPedido(pedido, rep);
  }

  async aceitarPedido(usuarioId: string, pedidoId: string) {
    const perfil = await this.obterPerfilFornecedorOuFalhar(usuarioId);
    const pedido = await this.repo.buscarPedidoPorId(pedidoId);

    if (!pedido || pedido.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Pedido não encontrado.');
    }

    try {
      const atualizado = await this.repo.transacionarAceitePedido(pedidoId, usuarioId);

      this.eventos.emitirPedidoAtualizado({
        pedidoId: atualizado.id,
        status: atualizado.status,
        clienteId: atualizado.clienteId,
        fornecedorUsuarioId: usuarioId,
        total: atualizado.total.toFixed(2),
      });

      await this.eventos.notificarAtualizacaoPedido(
        atualizado.clienteId,
        'Pedido aceito!',
        `Seu pedido no fornecedor ${perfil.nomeComercial} foi aceito e já vai ser preparado.`,
        atualizado.id,
      );

      return this.formatarPedido(atualizado);
    } catch (erro: any) {
      if (erro.message === 'STATUS_INVALIDO') {
        throw new BadRequestException('Apenas pedidos com status AGUARDANDO podem ser aceitos.');
      }
      if (erro.message === 'PEDIDO_EXPIRADO') {
        throw new BadRequestException('Este pedido expirou por falta de resposta em 10 minutos.');
      }
      if (erro.message?.startsWith('ESTOQUE_INSUFICIENTE:')) {
        const nomeItem = erro.message.split(':')[1];
        throw new ConflictException(`Estoque esgotado ou insuficiente para o item: ${nomeItem}.`);
      }
      if (erro.message === 'CAPACIDADE_EXCEDIDA') {
        throw new ConflictException('Sua capacidade de pedidos simultâneos foi atingida.');
      }
      throw erro;
    }
  }

  async recusarPedido(usuarioId: string, pedidoId: string, dto: RecusarPedidoAgoraDto) {
    const perfil = await this.obterPerfilFornecedorOuFalhar(usuarioId);
    const pedido = await this.repo.buscarPedidoPorId(pedidoId);

    if (!pedido || pedido.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Pedido não encontrado.');
    }

    if (pedido.status !== StatusPedidoAgora.AGUARDANDO) {
      throw new BadRequestException('Apenas pedidos com status AGUARDANDO podem ser recusados.');
    }

    const atualizado = await this.repo.atualizarStatusPedido(
      pedidoId,
      StatusPedidoAgora.RECUSADO,
      {
        autorId: usuarioId,
        autorDescricao: 'FORNECEDOR',
        motivo: dto.motivo,
      },
      { motivoRecusa: dto.motivo },
    );

    this.eventos.emitirPedidoAtualizado({
      pedidoId: atualizado.id,
      status: atualizado.status,
      clienteId: atualizado.clienteId,
      fornecedorUsuarioId: usuarioId,
      total: atualizado.total.toFixed(2),
    });

    await this.eventos.notificarAtualizacaoPedido(
      atualizado.clienteId,
      'Pedido recusado',
      `Seu pedido foi recusado pelo fornecedor: ${dto.motivo}`,
      atualizado.id,
    );

    return this.formatarPedido(atualizado);
  }

  async avancarPedido(usuarioId: string, pedidoId: string) {
    const perfil = await this.obterPerfilFornecedorOuFalhar(usuarioId);
    const pedido = await this.repo.buscarPedidoPorId(pedidoId);

    if (!pedido || pedido.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Pedido não encontrado.');
    }

    let statusNovo: StatusPedidoAgora;

    if (pedido.status === StatusPedidoAgora.ACEITO) {
      statusNovo = StatusPedidoAgora.PREPARANDO;
    } else if (pedido.status === StatusPedidoAgora.PREPARANDO) {
      statusNovo =
        pedido.modo === 'ENTREGA' ? StatusPedidoAgora.A_CAMINHO : StatusPedidoAgora.PRONTO;
    } else if (
      pedido.status === StatusPedidoAgora.A_CAMINHO ||
      pedido.status === StatusPedidoAgora.PRONTO
    ) {
      statusNovo = StatusPedidoAgora.CONCLUIDO;
    } else {
      throw new BadRequestException(
        `Não é possível avançar um pedido no status atual (${pedido.status}).`,
      );
    }

    const atualizado = await this.repo.atualizarStatusPedido(pedidoId, statusNovo, {
      autorId: usuarioId,
      autorDescricao: 'FORNECEDOR',
    });

    this.eventos.emitirPedidoAtualizado({
      pedidoId: atualizado.id,
      status: atualizado.status,
      clienteId: atualizado.clienteId,
      fornecedorUsuarioId: usuarioId,
      total: atualizado.total.toFixed(2),
    });

    const mensagensStatus: Record<string, string> = {
      PREPARANDO: 'Seu pedido está sendo preparado!',
      A_CAMINHO: 'Seu pedido saiu para entrega!',
      PRONTO: 'Seu pedido está pronto para retirada / reserva!',
      CONCLUIDO: 'Seu pedido foi concluído. Bom apetite / aproveite!',
    };

    await this.eventos.notificarAtualizacaoPedido(
      atualizado.clienteId,
      `Pedido ${statusNovo.toLowerCase()}`,
      mensagensStatus[statusNovo] ?? `Status atualizado para ${statusNovo}.`,
      atualizado.id,
    );

    return this.formatarPedido(atualizado);
  }

  async cancelarPedido(usuarioId: string, pedidoId: string, dto: CancelarPedidoAgoraDto) {
    const perfil = await this.obterPerfilFornecedorOuFalhar(usuarioId);
    const pedido = await this.repo.buscarPedidoPorId(pedidoId);

    if (!pedido || pedido.perfilFornecedorId !== perfil.id) {
      throw new NotFoundException('Pedido não encontrado.');
    }

    if (
      pedido.status === StatusPedidoAgora.CONCLUIDO ||
      pedido.status === StatusPedidoAgora.RECUSADO ||
      pedido.status === StatusPedidoAgora.EXPIRADO ||
      pedido.status === StatusPedidoAgora.CANCELADO
    ) {
      throw new BadRequestException('Este pedido não pode mais ser cancelado.');
    }

    // Se já passou de ACEITO, devolve estoque e conta como cancelamento em cima da hora
    const ehEmCimaDaHora = pedido.status !== StatusPedidoAgora.AGUARDANDO;
    const devolverEstoque = ehEmCimaDaHora;

    const atualizado = await this.repo.transacionarCancelamentoComDevolucaoEstoque(
      pedidoId,
      {
        autorId: usuarioId,
        autorDescricao: 'FORNECEDOR',
        motivo: dto.motivo ?? 'Cancelado pelo fornecedor.',
      },
      devolverEstoque,
      'FORNECEDOR',
      ehEmCimaDaHora,
    );

    this.eventos.emitirPedidoAtualizado({
      pedidoId: atualizado.id,
      status: atualizado.status,
      clienteId: atualizado.clienteId,
      fornecedorUsuarioId: usuarioId,
      total: atualizado.total.toFixed(2),
    });

    await this.eventos.notificarAtualizacaoPedido(
      atualizado.clienteId,
      'Pedido cancelado pelo fornecedor',
      dto.motivo ? `Motivo: ${dto.motivo}` : 'O fornecedor cancelou seu pedido.',
      atualizado.id,
    );

    return this.formatarPedido(atualizado);
  }

  // ---------------------------------------------------------------------------
  // Resumo
  // ---------------------------------------------------------------------------

  async obterResumo(usuarioId: string) {
    const perfil = await this.obterPerfilFornecedorOuFalhar(usuarioId);

    const hoje = new Date();
    const inicioDia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), 0, 0, 0);
    const fimDia = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate(), 23, 59, 59, 999);

    const resumoHoje = await this.repo.obterResumoHoje(perfil.id, inicioDia, fimDia);
    const selosEMetricas = await this.repo.calcularSelosFornecedor(perfil.id);

    return {
      ...resumoHoje,
      selos: selosEMetricas.selos,
      medianaAceiteMin: selosEMetricas.medianaAceiteMin,
      cancelamentosEmCimaDaHora90d: selosEMetricas.cancelamentosEmCimaDaHora90d,
      notaMedia: selosEMetricas.notaMedia,
      totalAvaliacoes: selosEMetricas.totalAvaliacoes,
    };
  }

  // ---------------------------------------------------------------------------
  // Utilitário de formatação
  // ---------------------------------------------------------------------------

  private formatarPedido(pedido: any, clienteReputacao?: ResumoNotaSimples) {
    const avaliacoes: Array<{
      autorPapel: PerfilUsuario;
      nota: number;
      etiquetas: string[];
      revelada: boolean;
    }> = Array.isArray(pedido.avaliacoes) ? pedido.avaliacoes : [];

    const minha = avaliacoes.find((a) => a.autorPapel === PerfilUsuario.FORNECEDOR);
    const doCliente = avaliacoes.find(
      (a) => a.autorPapel === PerfilUsuario.ORGANIZADOR && a.revelada,
    );

    return protegerPedido({
      id: pedido.id,
      clienteId: pedido.clienteId,
      clienteNome: pedido.cliente?.nome ?? null,
      ...(clienteReputacao ? { clienteReputacao } : {}),
      avaliadoPeloFornecedor: Boolean(minha),
      minhaAvaliacao: minha
        ? { nota: minha.nota, etiquetas: minha.etiquetas, revelada: minha.revelada }
        : null,
      avaliacaoDoCliente: doCliente
        ? { nota: doCliente.nota, etiquetas: doCliente.etiquetas }
        : null,
      perfilFornecedorId: pedido.perfilFornecedorId,
      modo: pedido.modo,
      status: pedido.status,
      endereco: pedido.endereco,
      horarioDesejado: pedido.horarioDesejado,
      horario: pedido.horarioDesejado,
      numeroPessoas: pedido.numeroPessoas,
      pessoas: pedido.numeroPessoas,
      observacao: pedido.observacao,
      subtotal: Number(pedido.subtotal).toFixed(2),
      taxaEntrega: Number(pedido.taxaEntrega).toFixed(2),
      total: Number(pedido.total).toFixed(2),
      expiraEm: pedido.expiraEm,
      motivoRecusa: pedido.motivoRecusa,
      motivoCancelamento: pedido.motivoCancelamento,
      canceladoPor: pedido.canceladoPor,
      cancelamentoEmCimaDaHora: pedido.cancelamentoEmCimaDaHora,
      criadoEm: pedido.criadoEm,
      atualizadoEm: pedido.atualizadoEm,
      itens: pedido.itens?.map((i: any) => ({
        id: i.id,
        itemAgoraId: i.itemAgoraId,
        nome: i.nome,
        quantidade: i.quantidade,
        precoUnitario: Number(i.precoUnitario).toFixed(2),
        subtotal: Number(i.subtotal).toFixed(2),
        observacao: i.observacao,
      })),
      historico: pedido.historico?.map((h: any) => ({
        id: h.id,
        statusAnterior: h.statusAnterior,
        statusNovo: h.statusNovo,
        autorId: h.autorId,
        autorDescricao: h.autorDescricao,
        motivo: h.motivo,
        criadoEm: h.criadoEm,
      })),
      cliente: pedido.cliente,
      bairro: pedido.bairro,
    }, 'FORNECEDOR');
  }
}
