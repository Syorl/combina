import { BadRequestException, NotFoundException } from '@nestjs/common';
import { StatusEvento } from '../../src/generated/prisma/client';
import { AgendaService } from '../../src/modules/agenda/service/agenda.service';

describe('AgendaService (unitário)', () => {
  let service: AgendaService;
  let repositoryMock: any;
  let eventosServiceMock: any;

  const eventoId = 'evento-uuid-1';
  const usuarioId = 'organizador-uuid-1';
  const dataEvento = new Date('2026-12-25T18:00:00.000Z');

  beforeEach(() => {
    repositoryMock = {
      criar: jest.fn(),
      buscarPorId: jest.fn(),
      listarPorEvento: jest.fn(),
      listarContratacoesAtivasPorEvento: jest.fn(),
      atualizar: jest.fn(),
      excluir: jest.fn(),
    };

    eventosServiceMock = {
      exigirOrganizadorDono: jest.fn().mockResolvedValue({
        id: eventoId,
        organizadorId: usuarioId,
        data: dataEvento,
        status: StatusEvento.ATIVO,
      }),
      exigirOrganizadorDonoParaEscrita: jest.fn().mockResolvedValue({
        id: eventoId,
        organizadorId: usuarioId,
        data: dataEvento,
        status: StatusEvento.ATIVO,
      }),
    };

    service = new AgendaService(repositoryMock, eventosServiceMock);
  });

  describe('criar', () => {
    it('cria item do cronograma quando fim >= inicio', async () => {
      const inicio = '2026-12-25T18:00:00.000Z';
      const fim = '2026-12-25T19:00:00.000Z';

      repositoryMock.criar.mockResolvedValue({
        id: 'item-1',
        eventoId,
        inicio: new Date(inicio),
        fim: new Date(fim),
        atividade: 'Cerimônia',
      });

      const res = await service.criar(usuarioId, eventoId, {
        inicio,
        fim,
        atividade: 'Cerimônia',
      });

      expect(res.origem).toBe('MANUAL');
      expect(res.atividade).toBe('Cerimônia');
    });

    it('lança BadRequestException quando fim < inicio', async () => {
      const inicio = '2026-12-25T19:00:00.000Z';
      const fim = '2026-12-25T18:00:00.000Z';

      await expect(
        service.criar(usuarioId, eventoId, {
          inicio,
          fim,
          atividade: 'Cerimônia',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('lança BadRequestException se data início for inválida', async () => {
      await expect(
        service.criar(usuarioId, eventoId, {
          inicio: 'invalida',
          atividade: 'Cerimônia',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('listar', () => {
    it('combina itens manuais e contratações ativas com fornecedor e serviço na data do evento', async () => {
      repositoryMock.listarPorEvento.mockResolvedValue([
        {
          id: 'manual-1',
          eventoId,
          inicio: new Date('2026-12-25T17:00:00.000Z'),
          fim: new Date('2026-12-25T17:30:00.000Z'),
          atividade: 'Chegada dos noivos',
          local: 'Entrada',
          observacao: null,
          criadoEm: new Date(),
          atualizadoEm: new Date(),
        },
      ]);

      repositoryMock.listarContratacoesAtivasPorEvento.mockResolvedValue([
        {
          id: 'contratacao-1',
          eventoId,
          perfilFornecedor: { nomeComercial: 'Buffet Delícia' },
          proposta: {
            descricao: 'Menu completo',
            solicitacao: {
              servico: { titulo: 'Buffet Premium' },
            },
          },
          criadoEm: new Date(),
          atualizadoEm: new Date(),
        },
      ]);

      const lista = await service.listar(usuarioId, eventoId);

      expect(lista).toHaveLength(2);
      expect(lista[0].origem).toBe('MANUAL');
      expect(lista[0].atividade).toBe('Chegada dos noivos');

      expect(lista[1].origem).toBe('CONTRATACAO');
      expect(lista[1].atividade).toBe('Buffet Delícia - Buffet Premium');
      expect(lista[1].inicio).toEqual(dataEvento);
      expect(lista[1].fim).toBeNull();
    });
  });

  describe('atualizar', () => {
    it('lança NotFoundException se item pertencer a outro evento', async () => {
      repositoryMock.buscarPorId.mockResolvedValue({
        id: 'item-outro',
        eventoId: 'outro-evento',
      });

      await expect(
        service.atualizar(usuarioId, eventoId, 'item-outro', {
          atividade: 'Nova',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('lança BadRequestException se novo fim for anterior ao início', async () => {
      repositoryMock.buscarPorId.mockResolvedValue({
        id: 'item-1',
        eventoId,
        inicio: new Date('2026-12-25T18:00:00.000Z'),
        fim: null,
      });

      await expect(
        service.atualizar(usuarioId, eventoId, 'item-1', {
          fim: '2026-12-25T17:00:00.000Z',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('excluir', () => {
    it('lança NotFoundException se item não existir ou pertencer a outro evento', async () => {
      repositoryMock.buscarPorId.mockResolvedValue(null);

      await expect(
        service.excluir(usuarioId, eventoId, 'item-inexistente'),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
