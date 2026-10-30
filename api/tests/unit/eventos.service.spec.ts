import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { StatusEvento, type Evento } from '../../src/generated/prisma/client';
import { EventosRepository } from '../../src/modules/eventos/repository/eventos.repository';
import { EquipeRepository } from '../../src/modules/equipe/repository/equipe.repository';
import { EventosService } from '../../src/modules/eventos/service/eventos.service';
import { LocalidadesService } from '../../src/modules/localidades/service/localidades.service';

describe('EventosService', () => {
  let service: EventosService;
  let repository: jest.Mocked<EventosRepository>;
  let equipe: jest.Mocked<EquipeRepository>;
  let localidades: jest.Mocked<LocalidadesService>;

  const organizadorId = 'organizador-uuid-1';
  const outroOrganizadorId = 'organizador-uuid-2';

  const eventoBase: any = {
    id: 'evento-uuid-1',
    organizadorId,
    nome: 'Casamento Teste',
    descricao: 'Descrição do casamento',
    data: new Date(Date.now() + 86400000 * 30), // 30 dias no futuro
    cidade: 'São Paulo',
    uf: 'SP',
    municipioId: 3550308,
    endereco: 'Rua das Flores, 123',
    convidadosEstimados: 150,
    status: StatusEvento.ATIVO,
    criadoEm: new Date(),
    atualizadoEm: new Date(),
  };

  beforeEach(() => {
    repository = {
      criar: jest.fn(),
      buscarPorId: jest.fn(),
      listarPorOrganizador: jest.fn(),
      contarPorOrganizador: jest.fn(),
      atualizar: jest.fn(),
      temContratacaoAtiva: jest.fn().mockResolvedValue(false),
    } as unknown as jest.Mocked<EventosRepository>;

    equipe = { ehMembroAtivo: jest.fn().mockResolvedValue(false) } as unknown as jest.Mocked<EquipeRepository>;
    localidades = {
      buscarPorCodigo: jest.fn().mockResolvedValue({
        codigoIbge: 3550308,
        nome: 'São Paulo',
        uf: 'SP',
        latitude: -23.5505,
        longitude: -46.6333,
        capital: true,
      }),
    } as unknown as jest.Mocked<LocalidadesService>;

    service = new EventosService(
      repository,
      equipe,
      { registrar: jest.fn().mockResolvedValue(undefined), registrarEm: jest.fn().mockResolvedValue(undefined) } as never,
      localidades,
      {} as never,
    );
  });

  describe('criar', () => {
    it('deve criar um evento com data futura com sucesso', async () => {
      const dataFutura = new Date(Date.now() + 86400000 * 10).toISOString();
      repository.criar.mockResolvedValue({ ...eventoBase, data: new Date(dataFutura) });

      const resultado = await service.criar(organizadorId, {
        nome: 'Festa de Aniversário',
        data: dataFutura,
        municipioId: 3550308,
      });

      expect(resultado).toBeDefined();
      expect(repository.criar).toHaveBeenCalledWith(
        expect.objectContaining({
          organizadorId,
          nome: 'Festa de Aniversário',
          municipioId: 3550308,
          cidade: 'São Paulo',
          uf: 'SP',
          status: StatusEvento.ATIVO,
        }),
      );
    });

    it('deve rejeitar criação de evento com data no passado', async () => {
      const dataPassada = new Date(Date.now() - 86400000).toISOString();

      await expect(
        service.criar(organizadorId, {
          nome: 'Festa Antiga',
          data: dataPassada,
          municipioId: 3550308,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(repository.criar).not.toHaveBeenCalled();
    });
  });

  describe('buscarPorId', () => {
    it('deve retornar o evento quando pertencer ao organizador', async () => {
      repository.buscarPorId.mockResolvedValue(eventoBase);

      const resultado = await service.buscarPorId(organizadorId, eventoBase.id);
      expect(resultado).toEqual(eventoBase);
    });

    it('deve lançar NotFoundException (404) quando o evento for de outro organizador', async () => {
      repository.buscarPorId.mockResolvedValue(eventoBase);

      await expect(service.buscarPorId(outroOrganizadorId, eventoBase.id)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('deve lançar NotFoundException (404) quando o evento não existir', async () => {
      repository.buscarPorId.mockResolvedValue(null);

      await expect(service.buscarPorId(organizadorId, 'inexistente')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('atualizar', () => {
    it('deve atualizar evento ativo com nova data futura', async () => {
      repository.buscarPorId.mockResolvedValue(eventoBase);
      const novaDataFutura = new Date(Date.now() + 86400000 * 60).toISOString();
      repository.atualizar.mockResolvedValue({ ...eventoBase, data: new Date(novaDataFutura) });

      const resultado = await service.atualizar(organizadorId, eventoBase.id, {
        data: novaDataFutura,
      });

      expect(resultado).toBeDefined();
      expect(repository.atualizar).toHaveBeenCalledWith(
        eventoBase.id,
        expect.objectContaining({ data: new Date(novaDataFutura) }),
      );
    });

    it('deve rejeitar atualização com data no passado', async () => {
      repository.buscarPorId.mockResolvedValue(eventoBase);
      const dataPassada = new Date(Date.now() - 86400000).toISOString();

      await expect(
        service.atualizar(organizadorId, eventoBase.id, { data: dataPassada }),
      ).rejects.toThrow(BadRequestException);

      expect(repository.atualizar).not.toHaveBeenCalled();
    });

    it('deve lançar BadRequestException ao tentar editar evento CANCELADO', async () => {
      repository.buscarPorId.mockResolvedValue({
        ...eventoBase,
        status: StatusEvento.CANCELADO,
      });

      await expect(
        service.atualizar(organizadorId, eventoBase.id, { nome: 'Novo Nome' }),
      ).rejects.toThrow(BadRequestException);

      expect(repository.atualizar).not.toHaveBeenCalled();
    });

    it('deve lançar NotFoundException se o evento for de outro organizador', async () => {
      repository.buscarPorId.mockResolvedValue(eventoBase);

      await expect(
        service.atualizar(outroOrganizadorId, eventoBase.id, { nome: 'Novo Nome' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('cancelar', () => {
    it('deve cancelar evento ativo com sucesso', async () => {
      repository.buscarPorId.mockResolvedValue(eventoBase);
      repository.atualizar.mockResolvedValue({
        ...eventoBase,
        status: StatusEvento.CANCELADO,
      });

      const resultado = await service.cancelar(organizadorId, eventoBase.id);

      expect(resultado.status).toBe(StatusEvento.CANCELADO);
      expect(repository.atualizar).toHaveBeenCalledWith(eventoBase.id, {
        status: StatusEvento.CANCELADO,
      });
    });

    it('deve ser idempotente caso o evento já esteja cancelado', async () => {
      const eventoCancelado = { ...eventoBase, status: StatusEvento.CANCELADO };
      repository.buscarPorId.mockResolvedValue(eventoCancelado);

      const resultado = await service.cancelar(organizadorId, eventoBase.id);

      expect(resultado.status).toBe(StatusEvento.CANCELADO);
      expect(repository.atualizar).not.toHaveBeenCalled();
    });

    it('deve lançar ConflictException se o evento tiver contratação ativa', async () => {
      repository.buscarPorId.mockResolvedValue(eventoBase);
      repository.temContratacaoAtiva.mockResolvedValue(true);

      await expect(service.cancelar(organizadorId, eventoBase.id)).rejects.toThrow(
        ConflictException,
      );
      expect(repository.atualizar).not.toHaveBeenCalled();
    });

    it('deve lançar NotFoundException se tentar cancelar evento de outro organizador', async () => {
      repository.buscarPorId.mockResolvedValue(eventoBase);

      await expect(service.cancelar(outroOrganizadorId, eventoBase.id)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('listar', () => {
    it('deve retornar lista paginada de eventos do organizador', async () => {
      repository.listarPorOrganizador.mockResolvedValue([eventoBase]);
      repository.contarPorOrganizador.mockResolvedValue(1);

      const resultado = await service.listar(organizadorId, { pagina: 1, porPagina: 10 });

      expect(resultado.dados).toHaveLength(1);
      expect(resultado.total).toBe(1);
      expect(resultado.pagina).toBe(1);
      expect(resultado.porPagina).toBe(10);
      expect(resultado.totalPaginas).toBe(1);
    });
  });
  describe('exigirAcessoEvento', () => {
    beforeEach(() => {
      repository.buscarPorId.mockResolvedValue(eventoBase);
    });

    it('libera o dono (leitura e escrita)', async () => {
      await expect(service.exigirAcessoEvento(organizadorId, eventoBase.id, { escrita: true })).resolves.toEqual(eventoBase);
    });

    it('libera membro ativo', async () => {
      equipe.ehMembroAtivo.mockResolvedValue(true);
      await expect(service.exigirAcessoEvento(outroOrganizadorId, eventoBase.id, { escrita: true })).resolves.toEqual(eventoBase);
      expect(equipe.ehMembroAtivo).toHaveBeenCalledWith(eventoBase.id, outroOrganizadorId);
    });

    it('nega quem não é dono nem membro ativo (convidado, recusado, removido, terceiro) com 404', async () => {
      equipe.ehMembroAtivo.mockResolvedValue(false);
      await expect(service.exigirAcessoEvento(outroOrganizadorId, eventoBase.id, { escrita: false })).rejects.toThrow(NotFoundException);
    });

    it('evento inexistente é 404 e evento cancelado bloqueia só a escrita', async () => {
      repository.buscarPorId.mockResolvedValueOnce(null);
      await expect(service.exigirAcessoEvento(organizadorId, 'x', { escrita: false })).rejects.toThrow(NotFoundException);
      repository.buscarPorId.mockResolvedValue({ ...eventoBase, status: StatusEvento.CANCELADO });
      await expect(service.exigirAcessoEvento(organizadorId, eventoBase.id, { escrita: true })).rejects.toThrow(BadRequestException);
      await expect(service.exigirAcessoEvento(organizadorId, eventoBase.id, { escrita: false })).resolves.toBeDefined();
    });
  });
});
