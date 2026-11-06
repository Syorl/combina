import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { StatusAprovacaoFornecedor, StatusPedidoAgora } from '../../src/generated/prisma/client';
import { AgoraClienteService } from '../../src/modules/agora/service/agora-cliente.service';
import { AgoraCronService } from '../../src/modules/agora/service/agora-cron.service';
import { AgoraFornecedorService } from '../../src/modules/agora/service/agora-fornecedor.service';

describe('Agora (Unitário - Regras de Negócio)', () => {
  let agoraRepoMock: any;
  let agoraEventosMock: any;
  let armazenamentoMock: any;
  let fornecedorService: AgoraFornecedorService;
  let clienteService: AgoraClienteService;
  let cronService: AgoraCronService;

  beforeEach(() => {
    agoraRepoMock = {
      buscarPerfilPorUsuarioId: jest.fn(),
      buscarPerfilPorId: jest.fn(),
      buscarDisponibilidade: jest.fn(),
      salvarDisponibilidade: jest.fn(),
      listarItensDoFornecedor: jest.fn(),
      listarItensAtivosDoFornecedor: jest.fn(),
      buscarItemPorId: jest.fn(),
      criarItem: jest.fn(),
      atualizarItem: jest.fn(),
      excluirItemSePossivel: jest.fn(),
      contarPedidosEmAndamento: jest.fn(),
      criarPedidoEmTransacao: jest.fn(),
      buscarPedidoPorId: jest.fn(),
      listarPedidosDoCliente: jest.fn(),
      listarPedidosDoFornecedor: jest.fn(),
      transacionarAceitePedido: jest.fn(),
      atualizarStatusPedido: jest.fn(),
      transacionarCancelamentoComDevolucaoEstoque: jest.fn(),
      buscarPedidosExpirados: jest.fn(),
      expirarPedido: jest.fn(),
      buscarCandidatosAbertos: jest.fn(),
      buscarBairroPorId: jest.fn(),
      obterResumoHoje: jest.fn(),
      calcularSelosFornecedor: jest.fn(),
      buscarUltimoPedidoConcluido: jest.fn(),
    };

    agoraEventosMock = {
      emitirPedidoAtualizado: jest.fn(),
      notificarNovoPedido: jest.fn().mockResolvedValue(undefined),
      notificarAtualizacaoPedido: jest.fn().mockResolvedValue(undefined),
    };

    armazenamentoMock = {
      processarESalvarFoto: jest.fn(),
      abrir: jest.fn(),
    };

    fornecedorService = new AgoraFornecedorService(agoraRepoMock, agoraEventosMock, armazenamentoMock);
    clienteService = new AgoraClienteService(agoraRepoMock, agoraEventosMock, { aplicar: jest.fn() } as never, { obterCardapioComAgregados: jest.fn().mockResolvedValue([]) } as never);
    cronService = new AgoraCronService(agoraRepoMock, agoraEventosMock);
  });

  describe('Cálculo de Total e Pedido Mínimo no Servidor', () => {
    it('deve calcular total usando os preços do banco e adicionar taxa de entrega apenas em modo ENTREGA', async () => {
      const fornecedor = {
        id: 'forn-1',
        statusAprovacao: 'APROVADO',
        usuario: { id: 'usr-forn-1' },
        disponibilidadeAgora: {
          aberto: true,
          abertoAte: null,
          entrega: true,
          retirada: true,
          taxaEntrega: { toFixed: () => '7.50', [Symbol.toPrimitive]: () => 7.5 },
          pedidoMinimo: null,
        },
      };
      agoraRepoMock.buscarPerfilPorId.mockResolvedValue(fornecedor);

      const itemPizza = {
        id: 'item-1',
        perfilFornecedorId: 'forn-1',
        nome: 'Pizza Margherita',
        preco: { toFixed: () => '50.00', [Symbol.toPrimitive]: () => 50 },
        ativo: true,
        estoqueDia: 10,
      };
      agoraRepoMock.buscarItemPorId.mockResolvedValue(itemPizza);

      agoraRepoMock.criarPedidoEmTransacao.mockImplementation((dados: any) => ({
        id: 'ped-1',
        ...dados,
        status: StatusPedidoAgora.AGUARDANDO,
        itens: dados.itens.map((i: any, idx: number) => ({ id: `pi-${idx}`, ...i })),
      }));

      const resEntrega = await clienteService.criarPedido('cliente-1', {
        perfilFornecedorId: 'forn-1',
        itens: [{ itemId: 'item-1', quantidade: 2 }],
        modo: 'ENTREGA' as any,
        endereco: 'Rua das Flores, 123',
      });

      // 2 * 50 = 100 de subtotal + 7.50 taxa = 107.50
      expect(resEntrega.subtotal).toBe('100.00');
      expect(resEntrega.taxaEntrega).toBe('7.50');
      expect(resEntrega.total).toBe('107.50');

      // Agora modo RETIRADA: taxa deve ser 0.00
      const resRetirada = await clienteService.criarPedido('cliente-1', {
        perfilFornecedorId: 'forn-1',
        itens: [{ itemId: 'item-1', quantidade: 2 }],
        modo: 'RETIRADA' as any,
      });

      expect(resRetirada.subtotal).toBe('100.00');
      expect(resRetirada.taxaEntrega).toBe('0.00');
      expect(resRetirada.total).toBe('100.00');
    });

    it('deve rejeitar pedido se subtotal for menor que o pedido mínimo do fornecedor', async () => {
      const fornecedor = {
        id: 'forn-1',
        statusAprovacao: 'APROVADO',
        usuario: { id: 'usr-forn-1' },
        disponibilidadeAgora: {
          aberto: true,
          abertoAte: null,
          entrega: true,
          taxaEntrega: { toFixed: () => '5.00', [Symbol.toPrimitive]: () => 5 },
          pedidoMinimo: { toFixed: () => '40.00', [Symbol.toPrimitive]: () => 40 },
        },
      };
      agoraRepoMock.buscarPerfilPorId.mockResolvedValue(fornecedor);

      const itemBebida = {
        id: 'item-1',
        perfilFornecedorId: 'forn-1',
        nome: 'Refrigerante 2L',
        preco: { toFixed: () => '12.00', [Symbol.toPrimitive]: () => 12 },
        ativo: true,
        estoqueDia: 5,
      };
      agoraRepoMock.buscarItemPorId.mockResolvedValue(itemBebida);

      await expect(
        clienteService.criarPedido('cliente-1', {
          perfilFornecedorId: 'forn-1',
          itens: [{ itemId: 'item-1', quantidade: 2 }], // 2 * 12 = 24 < 40
          modo: 'ENTREGA' as any,
          endereco: 'Rua X, 50',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('Estoque e Vagas: Reserva no Aceite e Proteção Contra Negativo', () => {
    it('deve rejeitar aceite com erro de conflito se estoque for insuficiente', async () => {
      agoraRepoMock.buscarPerfilPorUsuarioId.mockResolvedValue({ id: 'forn-1' });
      agoraRepoMock.buscarPedidoPorId.mockResolvedValue({
        id: 'ped-1',
        perfilFornecedorId: 'forn-1',
        status: StatusPedidoAgora.AGUARDANDO,
      });

      agoraRepoMock.transacionarAceitePedido.mockRejectedValue(
        new Error('ESTOQUE_INSUFICIENTE:Pizza Margherita'),
      );

      await expect(fornecedorService.aceitarPedido('usr-forn', 'ped-1')).rejects.toThrow(ConflictException);
    });

    it('deve devolver estoque quando pedido pós-aceite é cancelado', async () => {
      agoraRepoMock.buscarPerfilPorUsuarioId.mockResolvedValue({ id: 'forn-1', nomeComercial: 'Pizzaria' });
      agoraRepoMock.buscarPedidoPorId.mockResolvedValue({
        id: 'ped-1',
        perfilFornecedorId: 'forn-1',
        clienteId: 'cliente-1',
        status: StatusPedidoAgora.ACEITO, // Pós-aceite
        total: { toFixed: () => '50.00' },
        itens: [{ itemAgoraId: 'item-1', quantidade: 2, precoUnitario: 25, subtotal: 50 }],
      });

      agoraRepoMock.transacionarCancelamentoComDevolucaoEstoque.mockResolvedValue({
        id: 'ped-1',
        clienteId: 'cliente-1',
        status: StatusPedidoAgora.CANCELADO,
        canceladoPor: 'FORNECEDOR',
        cancelamentoEmCimaDaHora: true,
        total: { toFixed: () => '50.00' },
        subtotal: { toFixed: () => '50.00' },
        taxaEntrega: { toFixed: () => '0.00' },
        itens: [],
      });

      const res = await fornecedorService.cancelarPedido('usr-forn', 'ped-1', { motivo: 'Problema no forno' });
      expect(res.status).toBe(StatusPedidoAgora.CANCELADO);
      expect(res.cancelamentoEmCimaDaHora).toBe(true);

      // Garante que a transação de cancelamento com devolução de estoque foi chamada com devolverEstoque = true
      expect(agoraRepoMock.transacionarCancelamentoComDevolucaoEstoque).toHaveBeenCalledWith(
        'ped-1',
        expect.objectContaining({ motivo: 'Problema no forno' }),
        true,
        'FORNECEDOR',
        true,
      );
    });
  });

  describe('Transições Inválidas de Status', () => {
    it('não deve permitir aceitar um pedido que já está PREPARANDO ou CONCLUIDO', async () => {
      agoraRepoMock.buscarPerfilPorUsuarioId.mockResolvedValue({ id: 'forn-1' });
      agoraRepoMock.buscarPedidoPorId.mockResolvedValue({
        id: 'ped-1',
        perfilFornecedorId: 'forn-1',
        status: StatusPedidoAgora.PREPARANDO,
      });
      agoraRepoMock.transacionarAceitePedido.mockRejectedValue(new Error('STATUS_INVALIDO'));

      await expect(fornecedorService.aceitarPedido('usr-forn', 'ped-1')).rejects.toThrow(BadRequestException);
    });

    it('não deve permitir avançar um pedido no status CONCLUIDO', async () => {
      agoraRepoMock.buscarPerfilPorUsuarioId.mockResolvedValue({ id: 'forn-1' });
      agoraRepoMock.buscarPedidoPorId.mockResolvedValue({
        id: 'ped-1',
        perfilFornecedorId: 'forn-1',
        status: StatusPedidoAgora.CONCLUIDO,
      });

      await expect(fornecedorService.avancarPedido('usr-forn', 'ped-1')).rejects.toThrow(BadRequestException);
    });

    it('não deve permitir cancelar um pedido já concluído', async () => {
      agoraRepoMock.buscarPerfilPorUsuarioId.mockResolvedValue({ id: 'forn-1' });
      agoraRepoMock.buscarPedidoPorId.mockResolvedValue({
        id: 'ped-1',
        perfilFornecedorId: 'forn-1',
        status: StatusPedidoAgora.CONCLUIDO,
      });

      await expect(fornecedorService.cancelarPedido('usr-forn', 'ped-1', { motivo: 'Tarde demais' })).rejects.toThrow(
        BadRequestException,
      );
    });

    it('deve seguir o ciclo correto de avanço: ACEITO -> PREPARANDO -> A_CAMINHO -> CONCLUIDO', async () => {
      agoraRepoMock.buscarPerfilPorUsuarioId.mockResolvedValue({ id: 'forn-1' });

      // Passo 1: ACEITO -> PREPARANDO
      agoraRepoMock.buscarPedidoPorId.mockResolvedValueOnce({
        id: 'ped-1',
        perfilFornecedorId: 'forn-1',
        clienteId: 'cli-1',
        modo: 'ENTREGA',
        status: StatusPedidoAgora.ACEITO,
      });
      agoraRepoMock.atualizarStatusPedido.mockResolvedValueOnce({
        id: 'ped-1',
        clienteId: 'cli-1',
        status: StatusPedidoAgora.PREPARANDO,
        subtotal: 10,
        taxaEntrega: 0,
        total: { toFixed: () => '10.00' },
      });
      const p1 = await fornecedorService.avancarPedido('usr-forn', 'ped-1');
      expect(p1.status).toBe(StatusPedidoAgora.PREPARANDO);

      // Passo 2: PREPARANDO -> A_CAMINHO (em modo ENTREGA)
      agoraRepoMock.buscarPedidoPorId.mockResolvedValueOnce({
        id: 'ped-1',
        perfilFornecedorId: 'forn-1',
        clienteId: 'cli-1',
        modo: 'ENTREGA',
        status: StatusPedidoAgora.PREPARANDO,
      });
      agoraRepoMock.atualizarStatusPedido.mockResolvedValueOnce({
        id: 'ped-1',
        clienteId: 'cli-1',
        status: StatusPedidoAgora.A_CAMINHO,
        subtotal: 10,
        taxaEntrega: 0,
        total: { toFixed: () => '10.00' },
      });
      const p2 = await fornecedorService.avancarPedido('usr-forn', 'ped-1');
      expect(p2.status).toBe(StatusPedidoAgora.A_CAMINHO);

      // Passo 3: A_CAMINHO -> CONCLUIDO
      agoraRepoMock.buscarPedidoPorId.mockResolvedValueOnce({
        id: 'ped-1',
        perfilFornecedorId: 'forn-1',
        clienteId: 'cli-1',
        modo: 'ENTREGA',
        status: StatusPedidoAgora.A_CAMINHO,
      });
      agoraRepoMock.atualizarStatusPedido.mockResolvedValueOnce({
        id: 'ped-1',
        clienteId: 'cli-1',
        status: StatusPedidoAgora.CONCLUIDO,
        subtotal: 10,
        taxaEntrega: 0,
        total: { toFixed: () => '10.00' },
      });
      const p3 = await fornecedorService.avancarPedido('usr-forn', 'ped-1');
      expect(p3.status).toBe(StatusPedidoAgora.CONCLUIDO);
    });
  });

  describe('Expiração de Pedidos (Preguiçosa e Cron)', () => {
    it('deve marcar pedido como EXPIRADO durante leitura preguiçosa quando expiraEm já passou', async () => {
      const dataPassada = new Date(Date.now() - 5000);
      agoraRepoMock.buscarPedidoPorId.mockResolvedValue({
        id: 'ped-exp-1',
        clienteId: 'cli-1',
        perfilFornecedor: { usuarioId: 'usr-forn' },
        status: StatusPedidoAgora.AGUARDANDO,
        expiraEm: dataPassada,
      });

      agoraRepoMock.expirarPedido.mockResolvedValue({
        id: 'ped-exp-1',
        clienteId: 'cli-1',
        status: StatusPedidoAgora.EXPIRADO,
        subtotal: 20,
        taxaEntrega: 0,
        total: { toFixed: () => '20.00' },
        perfilFornecedor: { usuarioId: 'usr-forn' },
      });

      const res = await clienteService.obterPedido('cli-1', 'ped-exp-1');
      expect(res.status).toBe(StatusPedidoAgora.EXPIRADO);
      expect(agoraRepoMock.expirarPedido).toHaveBeenCalledWith('ped-exp-1');
      expect(agoraEventosMock.emitirPedidoAtualizado).toHaveBeenCalled();
    });

    it('cron deve buscar pedidos expirados e atualizá-los com notificação', async () => {
      agoraRepoMock.buscarPedidosExpirados.mockResolvedValue([
        {
          id: 'ped-1',
          perfilFornecedor: { usuarioId: 'usr-forn-1' },
        },
      ]);
      agoraRepoMock.expirarPedido.mockResolvedValue({
        id: 'ped-1',
        clienteId: 'cli-1',
        total: { toFixed: () => '30.00' },
      });

      await cronService.verificarPedidosExpirados();

      expect(agoraRepoMock.expirarPedido).toHaveBeenCalledWith('ped-1');
      expect(agoraEventosMock.notificarAtualizacaoPedido).toHaveBeenCalledTimes(2);
    });
  });

  describe('IDOR e Permissões de Acesso', () => {
    it('não deve permitir que Fornecedor B acesse ou modifique pedidos do Fornecedor A', async () => {
      agoraRepoMock.buscarPerfilPorUsuarioId.mockResolvedValue({ id: 'forn-B' });
      agoraRepoMock.buscarPedidoPorId.mockResolvedValue({
        id: 'ped-1',
        perfilFornecedorId: 'forn-A',
        status: StatusPedidoAgora.AGUARDANDO,
      });

      await expect(fornecedorService.aceitarPedido('usr-B', 'ped-1')).rejects.toThrow(NotFoundException);
      await expect(
        fornecedorService.recusarPedido('usr-B', 'ped-1', { motivo: 'Recusado' }),
      ).rejects.toThrow(NotFoundException);
      await expect(fornecedorService.avancarPedido('usr-B', 'ped-1')).rejects.toThrow(NotFoundException);
      await expect(
        fornecedorService.cancelarPedido('usr-B', 'ped-1', { motivo: 'Cancelar' }),
      ).rejects.toThrow(NotFoundException);
    });

    it('não deve permitir que Fornecedor B altere itens do Fornecedor A', async () => {
      agoraRepoMock.buscarPerfilPorUsuarioId.mockResolvedValue({ id: 'forn-B' });
      agoraRepoMock.buscarItemPorId.mockResolvedValue({
        id: 'item-1',
        perfilFornecedorId: 'forn-A',
      });

      await expect(fornecedorService.atualizarItem('usr-B', 'item-1', { nome: 'Hacked' })).rejects.toThrow(
        NotFoundException,
      );
      await expect(fornecedorService.excluirItem('usr-B', 'item-1')).rejects.toThrow(NotFoundException);
    });

    it('não deve permitir que Usuário C veja pedido entre Cliente A e Fornecedor B', async () => {
      agoraRepoMock.buscarPedidoPorId.mockResolvedValue({
        id: 'ped-1',
        clienteId: 'cliente-A',
        perfilFornecedor: { usuarioId: 'forn-B' },
      });

      await expect(clienteService.obterPedido('intruso-C', 'ped-1')).rejects.toThrow(NotFoundException);
    });

    it('fornecedor não aprovado não pode abrir no Combina Agora', async () => {
      agoraRepoMock.buscarPerfilPorUsuarioId.mockResolvedValue({
        id: 'forn-pendente',
        statusAprovacao: StatusAprovacaoFornecedor.PENDENTE,
      });

      await expect(
        fornecedorService.atualizarDisponibilidade('usr-pendente', {
          aberto: true,
          raioKm: 10,
          capacidadePedidosSimultaneos: 5,
          entrega: true,
          retirada: true,
          taxaEntrega: 0,
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
