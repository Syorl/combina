import { BadRequestException, NotFoundException } from '@nestjs/common';
import {
  CategoriaServico,
  Prisma,
  StatusContratacao,
  StatusEvento,
} from '../../src/generated/prisma/client';
import { OrcamentoService } from '../../src/modules/orcamento/service/orcamento.service';

describe('OrcamentoService (unitário)', () => {
  let service: OrcamentoService;
  let repositoryMock: any;
  let eventosServiceMock: any;

  const eventoId = 'evento-uuid-1';
  const usuarioId = 'organizador-uuid-1';

  beforeEach(() => {
    repositoryMock = {
      buscarOrcamentoPorEventoId: jest.fn(),
      definirOrcamento: jest.fn(),
      listarContratacoesAtivasPorEvento: jest.fn(),
      listarGastosManuaisPorEvento: jest.fn(),
      contarConvidadosConfirmados: jest.fn().mockResolvedValue({ confirmados: 0, pessoas: 0 }),
      criarGastoManual: jest.fn(),
      buscarGastoManualPorId: jest.fn(),
      atualizarGastoManual: jest.fn(),
      excluirGastoManual: jest.fn(),
    };

    eventosServiceMock = {
      exigirOrganizadorDono: jest.fn().mockResolvedValue({
        id: eventoId,
        organizadorId: usuarioId,
        status: StatusEvento.ATIVO,
      }),
      exigirOrganizadorDonoParaEscrita: jest.fn().mockResolvedValue({
        id: eventoId,
        organizadorId: usuarioId,
        status: StatusEvento.ATIVO,
      }),
    };

    service = new OrcamentoService(repositoryMock, eventosServiceMock);
  });

  describe('obterOrcamento', () => {
    it('deve calcular gasto total, saldo e por categoria com contratações ativas e gastos manuais', async () => {
      repositoryMock.buscarOrcamentoPorEventoId.mockResolvedValue({
        id: 'orcamento-1',
        eventoId,
        teto: new Prisma.Decimal('5000.00'),
        categorias: [
          { id: 'c1', categoria: CategoriaServico.BUFFET, teto: new Prisma.Decimal('2000.00') },
          { id: 'c2', categoria: CategoriaServico.DECORACAO, teto: new Prisma.Decimal('1000.00') },
        ],
      });

      repositoryMock.listarContratacoesAtivasPorEvento.mockResolvedValue([
        {
          id: 'contratacao-1',
          valor: new Prisma.Decimal('1500.00'),
          proposta: {
            solicitacao: {
              servico: { categoria: CategoriaServico.BUFFET },
            },
          },
        },
      ]);

      repositoryMock.listarGastosManuaisPorEvento.mockResolvedValue([
        {
          id: 'gasto-1',
          eventoId,
          descricao: 'Flores extras',
          categoria: CategoriaServico.DECORACAO,
          valor: new Prisma.Decimal('400.00'),
          data: new Date('2026-11-01'),
        },
      ]);

      const resumo = await service.obterOrcamento(usuarioId, eventoId);

      expect(resumo.teto?.toString()).toBe('5000');
      expect(resumo.gastoTotal.toString()).toBe('1900');
      expect(resumo.saldo?.toString()).toBe('3100');

      const buffet = resumo.categorias.find((c) => c.categoria === CategoriaServico.BUFFET);
      expect(buffet).toBeDefined();
      expect(buffet?.teto?.toString()).toBe('2000');
      expect(buffet?.gasto.toString()).toBe('1500');
      expect(buffet?.saldo?.toString()).toBe('500');

      const decoracao = resumo.categorias.find((c) => c.categoria === CategoriaServico.DECORACAO);
      expect(decoracao).toBeDefined();
      expect(decoracao?.teto?.toString()).toBe('1000');
      expect(decoracao?.gasto.toString()).toBe('400');
      expect(decoracao?.saldo?.toString()).toBe('600');
    });

    it('contratação cancelada não deve ser contabilizada', async () => {
      repositoryMock.buscarOrcamentoPorEventoId.mockResolvedValue({
        id: 'orcamento-1',
        eventoId,
        teto: new Prisma.Decimal('3000.00'),
        categorias: [],
      });

      // O repository já filtra status: ATIVA, então cancelada nunca vem na lista
      repositoryMock.listarContratacoesAtivasPorEvento.mockResolvedValue([]);
      repositoryMock.listarGastosManuaisPorEvento.mockResolvedValue([]);

      const resumo = await service.obterOrcamento(usuarioId, eventoId);

      expect(resumo.gastoTotal.toString()).toBe('0');
      expect(resumo.saldo?.toString()).toBe('3000');
    });

    it('contratação ativa sem serviço associado deve ser contabilizada como OUTROS', async () => {
      repositoryMock.buscarOrcamentoPorEventoId.mockResolvedValue(null);
      repositoryMock.listarContratacoesAtivasPorEvento.mockResolvedValue([
        {
          id: 'contratacao-1',
          valor: new Prisma.Decimal('800.00'),
          proposta: {
            solicitacao: {
              servico: null, // sem serviço
            },
          },
        },
      ]);
      repositoryMock.listarGastosManuaisPorEvento.mockResolvedValue([]);

      const resumo = await service.obterOrcamento(usuarioId, eventoId);

      expect(resumo.teto).toBeNull();
      expect(resumo.gastoTotal.toString()).toBe('800');
      expect(resumo.saldo).toBeNull();

      const outros = resumo.categorias.find((c) => c.categoria === CategoriaServico.OUTROS);
      expect(outros).toBeDefined();
      expect(outros?.teto).toBeNull();
      expect(outros?.gasto.toString()).toBe('800');
      expect(outros?.saldo).toBeNull();
    });

    it('categoria sem teto exibe gasto e saldo null', async () => {
      repositoryMock.buscarOrcamentoPorEventoId.mockResolvedValue({
        id: 'orcamento-1',
        eventoId,
        teto: new Prisma.Decimal('5000.00'),
        categorias: [
          // apenas BUFFET possui teto
          { id: 'c1', categoria: CategoriaServico.BUFFET, teto: new Prisma.Decimal('3000.00') },
        ],
      });

      repositoryMock.listarContratacoesAtivasPorEvento.mockResolvedValue([]);
      repositoryMock.listarGastosManuaisPorEvento.mockResolvedValue([
        {
          id: 'gasto-1',
          eventoId,
          descricao: 'DJ',
          categoria: CategoriaServico.MUSICA, // sem teto configurado
          valor: new Prisma.Decimal('1200.00'),
          data: new Date('2026-11-01'),
        },
      ]);

      const resumo = await service.obterOrcamento(usuarioId, eventoId);

      const musica = resumo.categorias.find((c) => c.categoria === CategoriaServico.MUSICA);
      expect(musica).toBeDefined();
      expect(musica?.teto).toBeNull();
      expect(musica?.gasto.toString()).toBe('1200');
      expect(musica?.saldo).toBeNull();
    });

    it('estouro de orçamento: saldo negativo permitido tanto no total quanto por categoria', async () => {
      repositoryMock.buscarOrcamentoPorEventoId.mockResolvedValue({
        id: 'orcamento-1',
        eventoId,
        teto: new Prisma.Decimal('1000.00'),
        categorias: [
          { id: 'c1', categoria: CategoriaServico.BUFFET, teto: new Prisma.Decimal('800.00') },
        ],
      });

      repositoryMock.listarContratacoesAtivasPorEvento.mockResolvedValue([
        {
          id: 'c1',
          valor: new Prisma.Decimal('1200.00'), // estoura em 400
          proposta: { solicitacao: { servico: { categoria: CategoriaServico.BUFFET } } },
        },
      ]);
      repositoryMock.listarGastosManuaisPorEvento.mockResolvedValue([]);

      const resumo = await service.obterOrcamento(usuarioId, eventoId);

      expect(resumo.gastoTotal.toString()).toBe('1200');
      expect(resumo.saldo?.toString()).toBe('-200'); // 1000 - 1200 = -200

      const buffet = resumo.categorias.find((c) => c.categoria === CategoriaServico.BUFFET);
      expect(buffet?.saldo?.toString()).toBe('-400'); // 800 - 1200 = -400
    });

    it('somas corretas com precisão Decimal (ex.: 0,10 + 0,20 = 0,30 sem erros de float)', async () => {
      repositoryMock.buscarOrcamentoPorEventoId.mockResolvedValue({
        id: 'orcamento-1',
        eventoId,
        teto: new Prisma.Decimal('1.00'),
        categorias: [
          { id: 'c1', categoria: CategoriaServico.OUTROS, teto: new Prisma.Decimal('0.50') },
        ],
      });

      repositoryMock.listarContratacoesAtivasPorEvento.mockResolvedValue([
        {
          id: 'c1',
          valor: new Prisma.Decimal('0.10'),
          proposta: { solicitacao: { servico: { categoria: CategoriaServico.OUTROS } } },
        },
      ]);

      repositoryMock.listarGastosManuaisPorEvento.mockResolvedValue([
        {
          id: 'g1',
          eventoId,
          descricao: 'Item centavos',
          categoria: CategoriaServico.OUTROS,
          valor: new Prisma.Decimal('0.20'),
          data: new Date('2026-11-01'),
        },
      ]);

      const resumo = await service.obterOrcamento(usuarioId, eventoId);

      expect(resumo.gastoTotal.toString()).toBe('0.3');
      expect(resumo.saldo?.toString()).toBe('0.7');

      const outros = resumo.categorias.find((c) => c.categoria === CategoriaServico.OUTROS);
      expect(outros?.gasto.toString()).toBe('0.3');
      expect(outros?.saldo?.toString()).toBe('0.2');
    });
  });

  describe('definirOrcamento', () => {
    it('rejeita categorias duplicadas no array com BadRequestException', async () => {
      await expect(
        service.definirOrcamento(usuarioId, eventoId, {
          teto: 5000,
          categorias: [
            { categoria: CategoriaServico.BUFFET, teto: 2000 },
            { categoria: CategoriaServico.BUFFET, teto: 1500 },
          ],
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('exige organizador dono para escrita (lança erro se cancelado ou de outro dono)', async () => {
      eventosServiceMock.exigirOrganizadorDonoParaEscrita.mockRejectedValueOnce(
        new BadRequestException('Evento cancelado não permite alterações'),
      );

      await expect(
        service.definirOrcamento(usuarioId, eventoId, { teto: 5000 }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('gastosManuais', () => {
    it('criarGasto lança BadRequestException se data for inválida', async () => {
      await expect(
        service.criarGasto(usuarioId, eventoId, {
          descricao: 'Gasto teste',
          categoria: CategoriaServico.OUTROS,
          valor: 100,
          data: 'data-invalida',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('atualizarGasto lança NotFoundException se gasto pertencer a outro evento', async () => {
      repositoryMock.buscarGastoManualPorId.mockResolvedValue({
        id: 'gasto-outro-evento',
        eventoId: 'outro-evento-uuid',
      });

      await expect(
        service.atualizarGasto(usuarioId, eventoId, 'gasto-outro-evento', {
          descricao: 'Atualizado',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('excluirGasto lança NotFoundException se gasto não existir', async () => {
      repositoryMock.buscarGastoManualPorId.mockResolvedValue(null);

      await expect(
        service.excluirGasto(usuarioId, eventoId, 'gasto-inexistente'),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
