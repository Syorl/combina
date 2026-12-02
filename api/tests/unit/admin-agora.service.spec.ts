import { NotFoundException } from '@nestjs/common';
import {
  AcaoAuditoria,
  CategoriaAgora,
  StatusPedidoAgora,
  TipoNotificacao,
} from '../../src/generated/prisma/client';
import { AdminAgoraRepository } from '../../src/modules/agora/admin/repository/admin-agora.repository';
import { AdminAgoraService } from '../../src/modules/agora/admin/service/admin-agora.service';
import { AuditoriaService } from '../../src/modules/auditoria/service/auditoria.service';

describe('AdminAgoraService (Unitário)', () => {
  let service: AdminAgoraService;
  let repository: jest.Mocked<AdminAgoraRepository>;
  let auditoria: jest.Mocked<AuditoriaService>;

  const adminId = 'adm-1111-1111';

  beforeEach(() => {
    repository = {
      obterFornecedoresAbertosAgora: jest.fn(),
      obterPedidosHoje: jest.fn(),
      obterChamadosEmAndamento: jest.fn(),
      obterTodosPedidosParaMetricas: jest.fn(),
      obterFornecedoresComContagens: jest.fn(),
      obterAvaliacoesItensDenunciadas: jest.fn(),
      obterOfertasAtivas: jest.fn(),
      buscarPerfilFornecedorPorId: jest.fn(),
      pausarFornecedorAgora: jest.fn(),
      criarNotificacao: jest.fn(),
      encerrarOferta: jest.fn(),
      buscarOfertaPorId: jest.fn(),
      ocultarAvaliacaoItem: jest.fn(),
      buscarAvaliacaoItemPorId: jest.fn(),
      obterPedidosCompletosParaCsv: jest.fn(),
    } as unknown as jest.Mocked<AdminAgoraRepository>;

    auditoria = {
      registrar: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<AuditoriaService>;

    service = new AdminAgoraService(repository, auditoria);
  });

  describe('obterAoVivo', () => {
    it('deve retornar fornecedores abertos, pedidos hoje com alerta de 5 minutos e chamados', async () => {
      const agora = new Date();
      const criadoHa7Min = new Date(agora.getTime() - 7 * 60 * 1000);
      const criadoHa1Min = new Date(agora.getTime() - 1 * 60 * 1000);

      repository.obterFornecedoresAbertosAgora.mockResolvedValue([
        {
          id: 'disp-1',
          capacidadePedidosSimultaneos: 5,
          abertoAte: new Date(agora.getTime() + 3600 * 1000),
          perfilFornecedor: {
            id: 'forn-1',
            nomeComercial: 'Pizzaria Napolitana',
            bairro: { nome: 'Pinheiros' },
            pedidosAgora: [{ id: 'p-1' }],
          },
        } as any,
      ]);

      repository.obterPedidosHoje.mockResolvedValue([
        {
          id: 'p-alerta-123',
          status: StatusPedidoAgora.AGUARDANDO,
          total: { toString: () => '85.50' },
          criadoEm: criadoHa7Min, // AGUARDANDO há mais de 5 minutos!
          cliente: { id: 'c-1', nome: 'Marina Alves', email: 'marina@exemplo.com' },
          perfilFornecedor: { id: 'forn-1', nomeComercial: 'Pizzaria Napolitana' },
          bairro: { id: 'b-1', nome: 'Pinheiros' },
        } as any,
        {
          id: 'p-recente-456',
          status: StatusPedidoAgora.AGUARDANDO,
          total: { toString: () => '40.00' },
          criadoEm: criadoHa1Min,
          cliente: { id: 'c-2', nome: 'Carlos Mendonça', email: 'carlos@exemplo.com' },
          perfilFornecedor: { id: 'forn-1', nomeComercial: 'Pizzaria Napolitana' },
          bairro: { id: 'b-1', nome: 'Pinheiros' },
        } as any,
      ]);

      repository.obterChamadosEmAndamento.mockResolvedValue([
        {
          id: 'chamado-1',
          descricao: 'Churrasco para 15 pessoas',
          criadoEm: agora,
          expiraEm: new Date(agora.getTime() + 600 * 1000),
          cliente: { id: 'c-3', nome: 'Juliana Costa' },
          bairro: { id: 'b-2', nome: 'Jardins' },
          respostas: [{ id: 'r-1' }, { id: 'r-2' }],
        } as any,
      ]);

      const res = await service.obterAoVivo();

      expect(res.fornecedoresAbertos).toHaveLength(1);
      expect(res.fornecedoresAbertos[0].nomeComercial).toBe('Pizzaria Napolitana');
      expect(res.fornecedoresAbertos[0].pedidosEmAndamento).toBe(1);

      expect(res.pedidosHoje.total).toBe(2);
      expect(res.pedidosHoje.porStatus[StatusPedidoAgora.AGUARDANDO]).toBe(2);

      // Deve ter detectado o pedido em alerta
      expect(res.pedidosAlerta).toHaveLength(1);
      expect(res.pedidosAlerta[0].id).toBe('p-alerta-123');
      expect(res.pedidosAlerta[0].minutosAguardando).toBeGreaterThanOrEqual(5);

      expect(res.chamadosEmAndamento).toHaveLength(1);
      expect(res.chamadosEmAndamento[0].totalRespostas).toBe(2);
    });
  });

  describe('obterMetricas', () => {
    it('deve calcular pedidos por hora, taxas de recusa/expiração e mapa de calor de bairros', async () => {
      const dataBase = new Date('2026-11-05T19:30:00Z');

      repository.obterTodosPedidosParaMetricas.mockResolvedValue([
        {
          id: 'ped-1',
          status: StatusPedidoAgora.CONCLUIDO,
          total: 80,
          criadoEm: dataBase,
          cancelamentoEmCimaDaHora: false,
          bairroId: 'b-pinheiros',
          bairro: { id: 'b-pinheiros', nome: 'Pinheiros' },
          itens: [
            { quantidade: 2, itemAgora: { categoria: CategoriaAgora.COMIDA } },
          ],
          historico: [
            {
              statusNovo: StatusPedidoAgora.ACEITO,
              criadoEm: new Date(dataBase.getTime() + 3 * 60 * 1000), // Aceito em 3 min
            },
          ],
        } as any,
        {
          id: 'ped-2',
          status: StatusPedidoAgora.RECUSADO,
          total: 50,
          criadoEm: dataBase,
          cancelamentoEmCimaDaHora: false,
          bairroId: 'b-pinheiros',
          bairro: { id: 'b-pinheiros', nome: 'Pinheiros' },
          itens: [
            { quantidade: 1, itemAgora: { categoria: CategoriaAgora.BEBIDA } },
          ],
          historico: [],
        } as any,
        {
          id: 'ped-3',
          status: StatusPedidoAgora.CANCELADO,
          total: 120,
          criadoEm: dataBase,
          cancelamentoEmCimaDaHora: true,
          bairroId: 'b-jardins',
          bairro: { id: 'b-jardins', nome: 'Jardins' },
          itens: [
            { quantidade: 3, itemAgora: { categoria: CategoriaAgora.COMIDA } },
          ],
          historico: [],
        } as any,
      ]);

      const res = await service.obterMetricas();

      expect(res.pedidosPorHora).toHaveLength(24);
      expect(res.tempoMedioAceiteMin).toBeCloseTo(3, 1);
      expect(res.taxaRecusaPct).toBeCloseTo(33.3, 1);
      expect(res.taxaCancelamentoEmCimaDaHoraPct).toBeCloseTo(33.3, 1);

      // Categorias mais pedidas
      expect(res.categoriasMaisPedidas[0].categoria).toBe(CategoriaAgora.COMIDA);
      expect(res.categoriasMaisPedidas[0].total).toBe(5);

      // Mapa de calor
      expect(res.mapaCalorBairros.length).toBe(2);
      const pinheiros = res.mapaCalorBairros.find((b) => b.bairroNome === 'Pinheiros');
      expect(pinheiros?.totalPedidos).toBe(2);
      expect(pinheiros?.intensidade).toBe(100);
    });
  });

  describe('obterQualidade', () => {
    it('deve retornar fornecedoresAtencao, avaliacoesItensDenunciadas e ofertasAtivas', async () => {
      const agora = new Date();
      repository.obterFornecedoresComContagens.mockResolvedValue([
        {
          id: 'forn-1',
          nomeComercial: 'Pizzaria Teste',
          bairro: { nome: 'Pinheiros' },
          disponibilidadeAgora: { aberto: true, abertoAte: new Date(agora.getTime() + 3600_000) },
          pedidosAgora: [
            { id: 'p-1', status: StatusPedidoAgora.RECUSADO },
            { id: 'p-2', status: StatusPedidoAgora.CONCLUIDO },
          ],
        } as any,
      ]);
      repository.obterAvaliacoesItensDenunciadas.mockResolvedValue([
        {
          id: 'av-item-1',
          nota: 1,
          comentario: 'Produto chegou frio',
          motivoDenuncia: 'Nota baixa crítica',
          criadoEm: agora,
          ocultadaEm: null,
          autor: { id: 'usr-1', nome: 'Marina Alves' },
          itemAgora: { nome: 'Pizza Calabresa', perfilFornecedor: { id: 'forn-1', nomeComercial: 'Pizzaria Teste' } },
        } as any,
      ]);
      repository.obterOfertasAtivas.mockResolvedValue([
        {
          id: 'of-1',
          titulo: 'Combo Noite',
          precoPromocional: { toString: () => '49.90' },
          descontoPercentual: 20,
          validaAte: new Date(agora.getTime() + 1800_000),
          perfilFornecedor: { id: 'forn-1', nomeComercial: 'Pizzaria Teste' },
        } as any,
      ]);

      const res = await service.obterQualidade();

      expect(res.fornecedoresAtencao).toHaveLength(1);
      expect(res.fornecedoresAtencao[0].taxaProblemaPct).toBe(50);
      expect(res.avaliacoesItensDenunciadas).toHaveLength(1);
      expect(res.avaliacoesItensDenunciadas[0].itemNome).toBe('Pizza Calabresa');
      expect(res.ofertasAtivas).toHaveLength(1);
      expect(res.ofertasAtivas[0].precoPromocional).toBe('49.90');
    });
  });

  describe('Ações de Moderação e Auditoria', () => {
    it('pausarFornecedor deve fechar disponibilidade, notificar e auditar', async () => {
      repository.buscarPerfilFornecedorPorId.mockResolvedValue({
        id: 'forn-1',
        nomeComercial: 'Hamburgueria Top',
        usuarioId: 'usr-forn-1',
      } as any);

      const res = await service.pausarFornecedor(adminId, 'forn-1');

      expect(res.mensagem).toContain('sucesso');
      expect(repository.pausarFornecedorAgora).toHaveBeenCalledWith('forn-1');
      expect(repository.criarNotificacao).toHaveBeenCalledWith(
        expect.objectContaining({
          usuarioId: 'usr-forn-1',
          tipo: TipoNotificacao.MODERACAO_ADVERTENCIA,
        }),
      );
      expect(auditoria.registrar).toHaveBeenCalledWith(
        expect.objectContaining({
          acao: AcaoAuditoria.ADMIN_AGORA_FORNECEDOR_PAUSADO,
          atorId: adminId,
          alvoId: 'forn-1',
        }),
      );
    });

    it('advertirFornecedor deve criar notificação e registrar auditoria', async () => {
      repository.buscarPerfilFornecedorPorId.mockResolvedValue({
        id: 'forn-2',
        nomeComercial: 'Adega Express',
        usuarioId: 'usr-forn-2',
      } as any);

      const res = await service.advertirFornecedor(adminId, 'forn-2', {
        motivo: 'Taxa de recusa excessiva',
      });

      expect(res.mensagem).toContain('sucesso');
      expect(repository.criarNotificacao).toHaveBeenCalledWith(
        expect.objectContaining({
          usuarioId: 'usr-forn-2',
          mensagem: expect.stringContaining('Taxa de recusa excessiva'),
        }),
      );
      expect(auditoria.registrar).toHaveBeenCalledWith(
        expect.objectContaining({
          acao: AcaoAuditoria.ADMIN_AGORA_FORNECEDOR_ADVERTIDO,
          atorId: adminId,
          alvoId: 'forn-2',
        }),
      );
    });

    it('encerrarOferta deve desativar a oferta e registrar auditoria', async () => {
      repository.buscarOfertaPorId.mockResolvedValue({
        id: 'of-1',
        titulo: 'Oferta Relâmpago Vencida',
      } as any);

      const res = await service.encerrarOferta(adminId, 'of-1');

      expect(res.mensagem).toContain('sucesso');
      expect(repository.encerrarOferta).toHaveBeenCalledWith('of-1');
      expect(auditoria.registrar).toHaveBeenCalledWith(
        expect.objectContaining({
          acao: AcaoAuditoria.ADMIN_AGORA_OFERTA_ENCERRADA,
          atorId: adminId,
          alvoId: 'of-1',
        }),
      );
    });

    it('ocultarAvaliacao deve definir ocultadaEm e auditar', async () => {
      repository.buscarAvaliacaoItemPorId.mockResolvedValue({
        id: 'av-1',
        nota: 1,
      } as any);

      const res = await service.ocultarAvaliacao(adminId, 'av-1');

      expect(res.mensagem).toContain('sucesso');
      expect(repository.ocultarAvaliacaoItem).toHaveBeenCalledWith('av-1');
      expect(auditoria.registrar).toHaveBeenCalledWith(
        expect.objectContaining({
          acao: AcaoAuditoria.ADMIN_AGORA_AVALIACAO_OCULTADA,
          atorId: adminId,
          alvoId: 'av-1',
        }),
      );
    });
  });

  describe('Exportação CSV', () => {
    it('deve gerar arquivo CSV escapado de pedidos e registrar auditoria', async () => {
      repository.obterPedidosCompletosParaCsv.mockResolvedValue([
        {
          id: 'ped-uuid-1234',
          status: StatusPedidoAgora.CONCLUIDO,
          modo: 'ENTREGA',
          total: { toString: () => '75.00' },
          cliente: { nome: 'Marina Alves', email: 'marina@exemplo.com' },
          perfilFornecedor: { nomeComercial: 'Pizzaria Napolitana' },
          bairro: { nome: 'Pinheiros' },
          itens: [{ nome: 'Pizza Margherita', quantidade: 1, precoUnitario: 75, subtotal: 75 }],
          criadoEm: new Date('2026-11-05T20:00:00Z'),
        } as any,
      ]);

      const res = await service.exportarCsv(adminId, 'pedidos');

      expect(res.nomeArquivo).toMatch(/^agora-pedidos-.*\.csv$/);
      expect(res.csv).toContain('ID,CODIGO,CLIENTE,EMAIL_CLIENTE,FORNECEDOR');
      expect(res.csv).toContain('"Marina Alves"');
      expect(res.csv).toContain('"Pizzaria Napolitana"');
      expect(res.csv).toContain('"75.00"');

      expect(auditoria.registrar).toHaveBeenCalledWith(
        expect.objectContaining({
          acao: AcaoAuditoria.ADMIN_AGORA_EXPORTACAO_CSV,
          atorId: adminId,
        }),
      );
    });

    it('deve gerar arquivo CSV de métricas quando solicitado', async () => {
      repository.obterTodosPedidosParaMetricas.mockResolvedValue([]);

      const res = await service.exportarCsv(adminId, 'metricas');

      expect(res.nomeArquivo).toMatch(/^agora-metricas-.*\.csv$/);
      expect(res.csv).toContain('INDICADOR,VALOR');
      expect(res.csv).toContain('Tempo Médio de Aceite (min)');
    });
  });
});
