import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { protegerPedido } from '../util/privacidade-pedido';
import { AvaliacoesItensService } from '../avaliacoes/avaliacoes-itens.service';
import { BeneficiosPedidoService } from '../../cupons/service/beneficios-pedido';
import { Prisma, StatusPedidoAgora } from '../../../generated/prisma/client';
import { ConsultaAbertosAgoraDto } from '../dto/abertos-agora.dto';
import { CancelarPedidoAgoraDto, CriarPedidoAgoraDto } from '../dto/pedido-agora.dto';
import { AgoraRepository, STATUS_EM_ANDAMENTO } from '../repository/agora.repository';
import { AgoraEventosService } from './agora-eventos.service';
import { calcularDistanciaHaversineKm } from './haversine.util';

@Injectable()
export class AgoraClienteService {
  constructor(
    private readonly repo: AgoraRepository,
    private readonly eventos: AgoraEventosService,
    private readonly beneficios: BeneficiosPedidoService,
    private readonly avaliacoesItens: AvaliacoesItensService,
  ) {}

  // ---------------------------------------------------------------------------
  // Abertos Agora
  // ---------------------------------------------------------------------------

  async listarAbertos(dto: ConsultaAbertosAgoraDto) {
    const candidatos = await this.repo.buscarCandidatosAbertos({
      municipioId: dto.municipioId,
      categoria: dto.categoria,
      modo: dto.modo,
      busca: dto.busca,
    });

    let coordsCliente: { latitude: number; longitude: number } | null = null;
    if (dto.bairroId) {
      const bairroCliente = await this.repo.buscarBairroPorId(dto.bairroId);
      if (bairroCliente?.latitude && bairroCliente?.longitude) {
        coordsCliente = {
          latitude: Number(bairroCliente.latitude),
          longitude: Number(bairroCliente.longitude),
        };
      }
    }

    const fornecedoresAbertos = [];

    for (const f of candidatos) {
      const disp = f.disponibilidadeAgora;
      if (!disp || !disp.aberto) continue;

      // Checa capacidade simultânea
      const emAndamento = await this.repo.contarPedidosEmAndamento(f.id);
      if (emAndamento >= disp.capacidadePedidosSimultaneos) {
        continue;
      }

      // Calcula distância geográfica
      let distanciaKm: number | null = null;
      let coordsFornecedor: { latitude: number; longitude: number } | null = null;

      if (f.bairro?.latitude && f.bairro?.longitude) {
        coordsFornecedor = {
          latitude: Number(f.bairro.latitude),
          longitude: Number(f.bairro.longitude),
        };
      } else if (f.municipio?.latitude && f.municipio?.longitude) {
        coordsFornecedor = {
          latitude: Number(f.municipio.latitude),
          longitude: Number(f.municipio.longitude),
        };
      }

      if (coordsCliente && coordsFornecedor) {
        distanciaKm = calcularDistanciaHaversineKm(
          coordsCliente.latitude,
          coordsCliente.longitude,
          coordsFornecedor.latitude,
          coordsFornecedor.longitude,
        );

        // Se está fora do raio de entrega/atendimento do fornecedor, filtra fora
        if (distanciaKm > disp.raioKm) {
          continue;
        }
      }

      // Selos e avaliações
      const metricas = await this.repo.calcularSelosFornecedor(f.id);

      // Menor tempo de preparo entre itens ativos
      const tempos = f.itensAgora.map((i: any) => i.tempoPreparoMin);
      const menorTempoPreparoMin = tempos.length > 0 ? Math.min(...tempos) : 30;

      fornecedoresAbertos.push({
        id: f.id,
        nomeComercial: f.nomeComercial,
        logoUrl: f.logoUrl,
        capaUrl: f.capaUrl,
        cidade: f.cidade,
        uf: f.uf,
        bairroNome: f.bairro?.nome ?? null,
        raioKm: disp.raioKm,
        taxaEntrega: disp.taxaEntrega.toFixed(2),
        pedidoMinimo: disp.pedidoMinimo ? disp.pedidoMinimo.toFixed(2) : null,
        entrega: disp.entrega,
        retirada: disp.retirada,
        fechaEm: disp.abertoAte,
        distanciaKm,
        selos: metricas.selos,
        notaMedia: metricas.notaMedia,
        totalAvaliacoes: metricas.totalAvaliacoes,
        menorTempoPreparoMin,
      });
    }

    // Ordenação da especificação:
    // 1. Distância Haversine ASC (se nulo, vai para o final)
    // 2. Selo RESPONDE_RAPIDO (tem o selo vem primeiro)
    // 3. Nota média DESC
    // 4. Menor tempo de preparo ASC
    fornecedoresAbertos.sort((a, b) => {
      if (a.distanciaKm !== null && b.distanciaKm !== null) {
        if (a.distanciaKm !== b.distanciaKm) return a.distanciaKm - b.distanciaKm;
      } else if (a.distanciaKm !== null) {
        return -1;
      } else if (b.distanciaKm !== null) {
        return 1;
      }

      const aResponde = a.selos.includes('RESPONDE_RAPIDO') ? 1 : 0;
      const bResponde = b.selos.includes('RESPONDE_RAPIDO') ? 1 : 0;
      if (aResponde !== bResponde) return bResponde - aResponde;

      if (a.notaMedia !== b.notaMedia) return b.notaMedia - a.notaMedia;

      return a.menorTempoPreparoMin - b.menorTempoPreparoMin;
    });

    return fornecedoresAbertos;
  }

  // ---------------------------------------------------------------------------
  // Cardápio do Fornecedor
  // ---------------------------------------------------------------------------

  /** Cardápio do fornecedor: `{ fornecedor, itens }`, com nota, selos e comentários recentes em cada item. */
  async obterCardapio(perfilFornecedorId: string, ordenacao?: string) {
    const fornecedor = await this.repo.buscarPerfilPorId(perfilFornecedorId);
    // Rota pública: loja pendente, reprovada ou suspensa não existe para quem navega.
    if (!fornecedor || fornecedor.statusAprovacao !== 'APROVADO') {
      throw new NotFoundException('Fornecedor não encontrado.');
    }

    const disp = fornecedor.disponibilidadeAgora;
    const itens = await this.avaliacoesItens.obterCardapioComAgregados(perfilFornecedorId, ordenacao);
    const metricas = await this.repo.calcularSelosFornecedor(perfilFornecedorId);

    const agora = new Date();
    const abertoAgora = Boolean(
      disp &&
        disp.aberto &&
        (!disp.abertoAte || disp.abertoAte > agora) &&
        fornecedor.statusAprovacao === 'APROVADO',
    );

    return {
      fornecedor: {
        id: fornecedor.id,
        nomeComercial: fornecedor.nomeComercial,
        descricao: fornecedor.descricao,
        logoUrl: fornecedor.logoUrl,
        capaUrl: fornecedor.capaUrl,
        cidade: fornecedor.cidade,
        uf: fornecedor.uf,
        bairro: fornecedor.bairro?.nome,
        abertoAgora,
        taxaEntrega: disp ? disp.taxaEntrega.toFixed(2) : '0.00',
        pedidoMinimo: disp?.pedidoMinimo ? disp.pedidoMinimo.toFixed(2) : null,
        raioKm: disp?.raioKm ?? 10,
        entrega: disp?.entrega ?? true,
        retirada: disp?.retirada ?? true,
        fechaEm: disp?.abertoAte,
        selos: metricas.selos,
        notaMedia: metricas.notaMedia,
        totalAvaliacoes: metricas.totalAvaliacoes,
      },
      itens,
    };
  }

  // ---------------------------------------------------------------------------
  // Criar Pedido
  // ---------------------------------------------------------------------------

  async criarPedido(clienteId: string, dto: CriarPedidoAgoraDto) {
    const fornecedor = await this.repo.buscarPerfilPorId(dto.perfilFornecedorId);
    if (!fornecedor) {
      throw new NotFoundException('Fornecedor não encontrado.');
    }

    const disp = fornecedor.disponibilidadeAgora;
    const agora = new Date();
    const aberto = Boolean(
      disp &&
        disp.aberto &&
        (!disp.abertoAte || disp.abertoAte > agora) &&
        fornecedor.statusAprovacao === 'APROVADO',
    );

    if (!aberto) {
      throw new BadRequestException('Este fornecedor não está aceitando pedidos agora.');
    }

    // Valida modo de entrega / retirada
    if (dto.modo === 'ENTREGA' && !disp!.entrega) {
      throw new BadRequestException('Este fornecedor não realiza entrega.');
    }
    if (dto.modo === 'RETIRADA' && !disp!.retirada) {
      throw new BadRequestException('Este fornecedor não aceita retirada.');
    }

    if (dto.modo === 'ENTREGA') {
      if (!dto.endereco || dto.endereco.trim().length === 0) {
        throw new BadRequestException('O endereço de entrega é obrigatório.');
      }
      if (dto.bairroId && fornecedor.bairro?.latitude && fornecedor.bairro?.longitude) {
        const bairroCliente = await this.repo.buscarBairroPorId(dto.bairroId);
        if (bairroCliente?.latitude && bairroCliente?.longitude) {
          const distKm = calcularDistanciaHaversineKm(
            Number(bairroCliente.latitude),
            Number(bairroCliente.longitude),
            Number(fornecedor.bairro.latitude),
            Number(fornecedor.bairro.longitude),
          );
          if (distKm > disp!.raioKm) {
            throw new BadRequestException(
              `O endereço informado está fora do raio de atendimento do fornecedor (${distKm} km > ${disp!.raioKm} km).`,
            );
          }
        }
      }
    }

    // Busca e valida cada item do pedido
    const itensFormatados: Array<{
      itemAgoraId: string;
      nome: string;
      quantidade: number;
      precoUnitario: Prisma.Decimal;
      subtotal: Prisma.Decimal;
      observacao?: string | null;
    }> = [];

    let subtotalNumero = 0;

    for (const itemDto of dto.itens) {
      const itemBanco = await this.repo.buscarItemPorId(itemDto.itemId);
      if (!itemBanco || itemBanco.perfilFornecedorId !== fornecedor.id || !itemBanco.ativo) {
        throw new BadRequestException(`Item inválido ou indisponível: ${itemDto.itemId}.`);
      }

      if (itemBanco.estoqueDia !== null && itemBanco.estoqueDia < itemDto.quantidade) {
        throw new BadRequestException(
          `Estoque insuficiente para o item ${itemBanco.nome} (disponível: ${itemBanco.estoqueDia}).`,
        );
      }

      const precoUnit = Number(itemBanco.preco);
      const subtotalItem = precoUnit * itemDto.quantidade;
      subtotalNumero += subtotalItem;

      itensFormatados.push({
        itemAgoraId: itemBanco.id,
        nome: itemBanco.nome,
        quantidade: itemDto.quantidade,
        precoUnitario: itemBanco.preco,
        subtotal: new Prisma.Decimal(subtotalItem.toFixed(2)),
        observacao: itemDto.observacao,
      });
    }

    // Valida pedido mínimo se configurado
    if (disp!.pedidoMinimo && subtotalNumero < Number(disp!.pedidoMinimo)) {
      throw new BadRequestException(
        `O pedido não atingiu o valor mínimo de R$ ${disp!.pedidoMinimo.toFixed(2)}.`,
      );
    }

    const taxaEntregaNumero = dto.modo === 'ENTREGA' ? Number(disp!.taxaEntrega) : 0;
    const totalNumero = subtotalNumero + taxaEntregaNumero;

    const expiraEm = new Date(Date.now() + 10 * 60 * 1000); // 10 minutos

    const subtotalDecimal = new Prisma.Decimal(subtotalNumero.toFixed(2));
    const pedido = await this.repo.criarPedidoEmTransacao({
      beneficios: (tx, pedidoId) =>
        this.beneficios.aplicar(tx, {
          clienteId,
          perfilFornecedorId: fornecedor.id,
          pedidoAgoraId: pedidoId,
          subtotal: subtotalDecimal,
          codigoCupom: dto.codigoCupom,
        }),
      clienteId,
      perfilFornecedorId: fornecedor.id,
      modo: dto.modo,
      bairroId: dto.bairroId,
      endereco: dto.endereco,
      horarioDesejado: dto.horario,
      numeroPessoas: dto.pessoas,
      observacao: dto.observacao,
      subtotal: new Prisma.Decimal(subtotalNumero.toFixed(2)),
      taxaEntrega: new Prisma.Decimal(taxaEntregaNumero.toFixed(2)),
      total: new Prisma.Decimal(totalNumero.toFixed(2)),
      expiraEm,
      itens: itensFormatados,
    });

    // Notificação e socket
    await this.eventos.notificarNovoPedido(
      fornecedor.usuario.id,
      pedido.id,
      Number(pedido.total).toFixed(2),
    );

    this.eventos.emitirPedidoAtualizado({
      pedidoId: pedido.id,
      status: pedido.status,
      clienteId,
      fornecedorUsuarioId: fornecedor.usuario.id,
      total: totalNumero.toFixed(2),
      expiraEm: expiraEm.toISOString(),
    });

    return this.formatarPedido(pedido);
  }

  // ---------------------------------------------------------------------------
  // Listar e Obter Pedidos do Cliente
  // ---------------------------------------------------------------------------

  async listarMeusPedidos(clienteId: string) {
    const pedidos = await this.repo.listarPedidosDoCliente(clienteId);
    const agora = new Date();
    const formatados = [];

    for (const pedido of pedidos) {
      if (pedido.status === StatusPedidoAgora.AGUARDANDO && pedido.expiraEm && pedido.expiraEm <= agora) {
        const expirado = await this.repo.expirarPedido(pedido.id);
        this.eventos.emitirPedidoAtualizado({
          pedidoId: pedido.id,
          status: StatusPedidoAgora.EXPIRADO,
          clienteId,
          fornecedorUsuarioId: expirado.perfilFornecedor.usuarioId,
          total: expirado.total.toFixed(2),
        });
        formatados.push(this.formatarPedido(expirado));
      } else {
        formatados.push(this.formatarPedido(pedido));
      }
    }

    return formatados;
  }

  async obterPedido(usuarioId: string, pedidoId: string) {
    const pedido = await this.repo.buscarPedidoPorId(pedidoId);
    if (!pedido) {
      throw new NotFoundException('Pedido não encontrado.');
    }

    // IDOR check: usuário precisa ser o cliente OU o fornecedor do pedido
    const ehCliente = pedido.clienteId === usuarioId;
    const ehFornecedor = pedido.perfilFornecedor.usuarioId === usuarioId;

    if (!ehCliente && !ehFornecedor) {
      throw new NotFoundException('Pedido não encontrado.');
    }

    // Checagem preguiçosa de expiração
    if (pedido.status === StatusPedidoAgora.AGUARDANDO && pedido.expiraEm && pedido.expiraEm <= new Date()) {
      const expirado = await this.repo.expirarPedido(pedido.id);
      this.eventos.emitirPedidoAtualizado({
        pedidoId: pedido.id,
        status: StatusPedidoAgora.EXPIRADO,
        clienteId: expirado.clienteId,
        fornecedorUsuarioId: expirado.perfilFornecedor.usuarioId,
        total: expirado.total.toFixed(2),
      });
      return this.formatarPedido(expirado, ehCliente ? 'CLIENTE' : 'FORNECEDOR');
    }

    return this.formatarPedido(pedido, ehCliente ? 'CLIENTE' : 'FORNECEDOR');
  }

  async cancelarPedido(clienteId: string, pedidoId: string, dto: CancelarPedidoAgoraDto) {
    const pedido = await this.repo.buscarPedidoPorId(pedidoId);
    if (!pedido || pedido.clienteId !== clienteId) {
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

    const ehEmCimaDaHora = pedido.status !== StatusPedidoAgora.AGUARDANDO;
    if (ehEmCimaDaHora && (!dto.motivo || dto.motivo.trim().length === 0)) {
      throw new BadRequestException(
        'Informe o motivo do cancelamento para pedidos já confirmados pelo fornecedor.',
      );
    }

    const atualizado = await this.repo.transacionarCancelamentoComDevolucaoEstoque(
      pedidoId,
      {
        autorId: clienteId,
        autorDescricao: 'CLIENTE',
        motivo: dto.motivo ?? 'Cancelado pelo cliente.',
      },
      ehEmCimaDaHora,
      'CLIENTE',
      ehEmCimaDaHora,
    );

    this.eventos.emitirPedidoAtualizado({
      pedidoId: atualizado.id,
      status: atualizado.status,
      clienteId,
      fornecedorUsuarioId: atualizado.perfilFornecedor.usuarioId,
      total: atualizado.total.toFixed(2),
    });

    await this.eventos.notificarAtualizacaoPedido(
      atualizado.perfilFornecedor.usuarioId,
      'Pedido cancelado pelo cliente',
      dto.motivo
        ? `O cliente cancelou o pedido. Motivo: ${dto.motivo}`
        : 'O cliente cancelou o pedido.',
      atualizado.id,
      '/fornecedor/agora/pedidos',
    );

    return this.formatarPedido(atualizado);
  }

  // ---------------------------------------------------------------------------
  // Último Repetível
  // ---------------------------------------------------------------------------

  async obterUltimoRepetivel(clienteId: string) {
    const ultimo = await this.repo.buscarUltimoPedidoConcluido(clienteId);
    if (!ultimo) {
      return null;
    }

    const f = ultimo.perfilFornecedor;
    const disp = f.disponibilidadeAgora;
    const itensAtivosMap = new Map(f.itensAgora.map((i) => [i.id, i]));

    const itensRepetiveis = [];
    for (const itemPedido of ultimo.itens) {
      if (itemPedido.itemAgoraId && itensAtivosMap.has(itemPedido.itemAgoraId)) {
        const itemAtual = itensAtivosMap.get(itemPedido.itemAgoraId)!;
        itensRepetiveis.push({
          itemId: itemAtual.id,
          nome: itemAtual.nome,
          precoAtual: itemAtual.preco.toFixed(2),
          quantidadeOriginal: itemPedido.quantidade,
          unidade: itemAtual.unidade,
          estoqueDisponivel: itemAtual.estoqueDia,
          fotoUrl: itemAtual.fotoUrl,
        });
      }
    }

    if (itensRepetiveis.length === 0) {
      return null;
    }

    return {
      pedidoOriginalId: ultimo.id,
      perfilFornecedorId: f.id,
      nomeFornecedor: f.nomeComercial,
      logoUrl: f.logoUrl,
      modo: ultimo.modo,
      fornecedorAbertoAgora: Boolean(
        disp &&
          disp.aberto &&
          (!disp.abertoAte || disp.abertoAte > new Date()) &&
          f.statusAprovacao === 'APROVADO',
      ),
      itens: itensRepetiveis,
    };
  }

  // ---------------------------------------------------------------------------
  // Utilitário de formatação
  // ---------------------------------------------------------------------------

  /** `papel`: quem está lendo (o fornecedor também consulta `GET /agora/pedidos/:id`). */
  private formatarPedido(pedido: any, papel: 'CLIENTE' | 'FORNECEDOR' = 'CLIENTE') {
    return protegerPedido({
      id: pedido.id,
      clienteId: pedido.clienteId,
      perfilFornecedorId: pedido.perfilFornecedorId,
      modo: pedido.modo,
      status: pedido.status,
      endereco: pedido.endereco,
      horarioDesejado: pedido.horarioDesejado,
      numeroPessoas: pedido.numeroPessoas,
      observacao: pedido.observacao,
      subtotal: Number(pedido.subtotal).toFixed(2),
      taxaEntrega: Number(pedido.taxaEntrega).toFixed(2),
      total: Number(pedido.total).toFixed(2),
      desconto: Number(pedido.desconto ?? 0).toFixed(2),
      descontoFidelidade: Number(pedido.descontoFidelidade ?? 0).toFixed(2),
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
      perfilFornecedor: pedido.perfilFornecedor,
      cliente: pedido.cliente,
      bairro: pedido.bairro,
    }, papel);
  }
}
