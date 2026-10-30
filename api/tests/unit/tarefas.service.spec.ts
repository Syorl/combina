import { BadRequestException, NotFoundException } from '@nestjs/common';
import { StatusEvento, StatusTarefa } from '../../src/generated/prisma/client';
import { TarefasService } from '../../src/modules/tarefas/service/tarefas.service';

describe('TarefasService (unitário)', () => {
  let service: TarefasService;
  let repositoryMock: any;
  let eventosServiceMock: any;

  const eventoId = 'evento-uuid-1';
  const usuarioId = 'organizador-uuid-1';

  beforeEach(() => {
    repositoryMock = {
      criar: jest.fn(),
      buscarPorId: jest.fn(),
      listar: jest.fn(),
      atualizar: jest.fn(),
      excluir: jest.fn(),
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

    service = new TarefasService(repositoryMock, eventosServiceMock);
  });

  describe('criar', () => {
    it('cria uma tarefa com sucesso', async () => {
      const mockCriada = {
        id: 'tarefa-1',
        eventoId,
        titulo: 'Comprar convites',
        status: StatusTarefa.PENDENTE,
        ordem: 0,
      };
      repositoryMock.criar.mockResolvedValue(mockCriada);

      const resultado = await service.criar(usuarioId, eventoId, {
        titulo: 'Comprar convites',
      });

      expect(resultado).toEqual(mockCriada);
      expect(repositoryMock.criar).toHaveBeenCalledWith(
        expect.objectContaining({
          eventoId,
          titulo: 'Comprar convites',
          ordem: 0,
        }),
      );
    });

    it('lança BadRequestException se prazo for inválido', async () => {
      await expect(
        service.criar(usuarioId, eventoId, {
          titulo: 'Comprar convites',
          prazo: 'data-invalida',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('lança BadRequestException se evento estiver cancelado', async () => {
      eventosServiceMock.exigirOrganizadorDonoParaEscrita.mockRejectedValueOnce(
        new BadRequestException('Evento cancelado não permite alterações'),
      );

      await expect(
        service.criar(usuarioId, eventoId, { titulo: 'Tarefa' }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('listar', () => {
    it('lista tarefas chamando o repositório com filtro opcional', async () => {
      repositoryMock.listar.mockResolvedValue([]);

      await service.listar(usuarioId, eventoId, { status: StatusTarefa.PENDENTE });

      expect(repositoryMock.listar).toHaveBeenCalledWith(eventoId, StatusTarefa.PENDENTE);
    });
  });

  describe('atualizar', () => {
    it('lança NotFoundException se tarefa pertencer a outro evento', async () => {
      repositoryMock.buscarPorId.mockResolvedValue({
        id: 'tarefa-outro',
        eventoId: 'outro-evento',
      });

      await expect(
        service.atualizar(usuarioId, eventoId, 'tarefa-outro', {
          titulo: 'Novo titulo',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('atualiza tarefa com sucesso', async () => {
      repositoryMock.buscarPorId.mockResolvedValue({
        id: 'tarefa-1',
        eventoId,
        titulo: 'Velho',
      });
      repositoryMock.atualizar.mockResolvedValue({
        id: 'tarefa-1',
        eventoId,
        titulo: 'Novo',
      });

      const res = await service.atualizar(usuarioId, eventoId, 'tarefa-1', {
        titulo: 'Novo',
      });

      expect(res.titulo).toBe('Novo');
    });
  });

  describe('excluir', () => {
    it('lança NotFoundException se tarefa não existir ou for de outro evento', async () => {
      repositoryMock.buscarPorId.mockResolvedValue(null);

      await expect(
        service.excluir(usuarioId, eventoId, 'tarefa-inexistente'),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
