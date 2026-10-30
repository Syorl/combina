import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import {
  StatusAprovacaoFornecedor,
  StatusEvento,
  StatusSolicitacao,
  type Evento,
  type PerfilFornecedor,
  type Solicitacao,
} from '../../src/generated/prisma/client';
import { EventosRepository } from '../../src/modules/eventos/repository/eventos.repository';
import { FornecedoresRepository } from '../../src/modules/fornecedores/repository/fornecedores.repository';
import { ServicosRepository } from '../../src/modules/servicos/repository/servicos.repository';
import { AvaliacoesRepository } from '../../src/modules/avaliacoes/repository/avaliacoes.repository';
import { NotificacoesService } from '../../src/modules/notificacoes/service/notificacoes.service';
import {
  SolicitacoesRepository,
  type SolicitacaoComRelacoes,
} from '../../src/modules/solicitacoes/repository/solicitacoes.repository';
import { SolicitacoesService } from '../../src/modules/solicitacoes/service/solicitacoes.service';

describe('SolicitacoesService', () => {
  let service: SolicitacoesService;
  let solicitacoesRepo: jest.Mocked<SolicitacoesRepository>;
  let eventosRepo: jest.Mocked<EventosRepository>;
  let fornecedoresRepo: jest.Mocked<FornecedoresRepository>;
  let servicosRepo: jest.Mocked<ServicosRepository>;
  let avaliacoesRepo: jest.Mocked<AvaliacoesRepository>;
  let notificacoesService: jest.Mocked<NotificacoesService>;

  const organizadorId = 'organizador-uuid-1';
  const fornecedorUsuarioId = 'fornecedor-user-uuid-1';
  const fornecedorId = 'fornecedor-perfil-uuid-1';
  const eventoId = 'evento-uuid-1';

  const eventoValido: Evento = {
    id: eventoId,
    organizadorId,
    nome: 'Festa de Formatura',
    descricao: 'Formatura Medicina',
    data: new Date(Date.now() + 86400000 * 30),
    cidade: 'São Paulo',
    uf: 'SP',
    endereco: null,
    convidadosEstimados: 300,
    status: StatusEvento.ATIVO,
    criadoEm: new Date(),
    atualizadoEm: new Date(),
  };

  const fornecedorAprovado: PerfilFornecedor = {
    id: fornecedorId,
    usuarioId: fornecedorUsuarioId,
    nomeComercial: 'Buffet Estrela',
    descricao: 'Buffet requintado',
    cidade: 'São Paulo',
    uf: 'SP',
    telefone: '11999999999',
    statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
    motivoStatus: null,
    aprovadoEm: new Date(),
    criadoEm: new Date(),
    atualizadoEm: new Date(),
  };

  const solicitacaoBase: Solicitacao = {
    id: 'solicitacao-uuid-1',
    eventoId,
    perfilFornecedorId: fornecedorId,
    servicoId: null,
    mensagem: 'Olá, gostaria de orçamento',
    status: StatusSolicitacao.PENDENTE,
    motivoRecusa: null,
    criadoEm: new Date(),
    atualizadoEm: new Date(),
  };

  const solicitacaoComRelacoes: SolicitacaoComRelacoes = {
    ...solicitacaoBase,
    evento: {
      ...eventoValido,
      organizador: {
        id: organizadorId,
        nome: 'Carlos Organizador',
        email: 'carlos@organizador.com',
      },
    },
    perfilFornecedor: fornecedorAprovado,
    servico: null,
    propostas: [],
  };

  beforeEach(() => {
    solicitacoesRepo = {
      criar: jest.fn(),
      buscarPorId: jest.fn(),
      buscarPorIdCompleta: jest.fn(),
      buscarAtiva: jest.fn(),
      listarEnviadas: jest.fn(),
      contarEnviadas: jest.fn(),
      listarRecebidas: jest.fn(),
      contarRecebidas: jest.fn(),
      atualizar: jest.fn(),
      executarTransacao: jest.fn().mockImplementation((fn: (tx: any) => any) =>
        fn({
          proposta: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
          solicitacao: { update: jest.fn().mockResolvedValue(solicitacaoBase) },
        }),
      ),
    } as unknown as jest.Mocked<SolicitacoesRepository>;

    eventosRepo = {
      buscarPorId: jest.fn(),
    } as unknown as jest.Mocked<EventosRepository>;

    fornecedoresRepo = {
      buscarPorId: jest.fn(),
      buscarPorUsuarioId: jest.fn().mockImplementation(async (id: string) =>
        id === fornecedorUsuarioId ? fornecedorAprovado : null,
      ),
    } as unknown as jest.Mocked<FornecedoresRepository>;

    servicosRepo = {
      buscarPorId: jest.fn(),
    } as unknown as jest.Mocked<ServicosRepository>;

    avaliacoesRepo = {
      obterStatsOrganizador: jest.fn().mockResolvedValue({ notaMedia: 4.8, totalAvaliacoes: 5 }),
    } as unknown as jest.Mocked<AvaliacoesRepository>;

    notificacoesService = {
      notificar: jest.fn().mockResolvedValue({ id: 'notif-1' }),
    } as unknown as jest.Mocked<NotificacoesService>;

    service = new SolicitacoesService(
      solicitacoesRepo,
      eventosRepo,
      fornecedoresRepo,
      servicosRepo,
      avaliacoesRepo,
      notificacoesService,
    );
  });

  describe('criar', () => {
    it('deve criar solicitação com sucesso para evento ativo e fornecedor aprovado', async () => {
      eventosRepo.buscarPorId.mockResolvedValue(eventoValido);
      fornecedoresRepo.buscarPorId.mockResolvedValue(fornecedorAprovado);
      solicitacoesRepo.buscarAtiva.mockResolvedValue(null);
      solicitacoesRepo.criar.mockResolvedValue(solicitacaoBase);

      const res = await service.criar(organizadorId, {
        eventoId,
        fornecedorId,
        mensagem: 'Gostaria de uma proposta',
      });

      expect(res).toEqual(solicitacaoBase);
      expect(solicitacoesRepo.criar).toHaveBeenCalledWith(
        expect.objectContaining({
          eventoId,
          perfilFornecedorId: fornecedorId,
          status: StatusSolicitacao.PENDENTE,
        }),
      );
    });

    it('deve lançar 404 se evento for de outro organizador ou não existir', async () => {
      eventosRepo.buscarPorId.mockResolvedValue({
        ...eventoValido,
        organizadorId: 'outro-organizador',
      });

      await expect(
        service.criar(organizadorId, {
          eventoId,
          fornecedorId,
          mensagem: 'Mensagem',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('deve lançar 400 se o evento estiver cancelado ou no passado', async () => {
      eventosRepo.buscarPorId.mockResolvedValue({
        ...eventoValido,
        status: StatusEvento.CANCELADO,
      });

      await expect(
        service.criar(organizadorId, {
          eventoId,
          fornecedorId,
          mensagem: 'Mensagem',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('deve lançar 404 se fornecedor não for aprovado', async () => {
      eventosRepo.buscarPorId.mockResolvedValue(eventoValido);
      fornecedoresRepo.buscarPorId.mockResolvedValue({
        ...fornecedorAprovado,
        statusAprovacao: StatusAprovacaoFornecedor.PENDENTE,
      });

      await expect(
        service.criar(organizadorId, {
          eventoId,
          fornecedorId,
          mensagem: 'Mensagem',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('deve lançar 409 se já existir solicitação em andamento para o mesmo evento e fornecedor', async () => {
      eventosRepo.buscarPorId.mockResolvedValue(eventoValido);
      fornecedoresRepo.buscarPorId.mockResolvedValue(fornecedorAprovado);
      solicitacoesRepo.buscarAtiva.mockResolvedValue(solicitacaoBase);

      await expect(
        service.criar(organizadorId, {
          eventoId,
          fornecedorId,
          mensagem: 'Mensagem',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('buscarPorId', () => {
    it('deve retornar dados sanitizados sem e-mail do organizador para o fornecedor', async () => {
      solicitacoesRepo.buscarPorIdCompleta.mockResolvedValue(solicitacaoComRelacoes);

      const res = await service.buscarPorId(fornecedorUsuarioId, solicitacaoBase.id);

      expect(res).toBeDefined();
      expect(res.evento).toHaveProperty('organizador');
      expect((res.evento as any).organizador.nome).toBe('Carlos Organizador');
      expect((res.evento as any).organizador).not.toHaveProperty('email');
    });

    it('deve lançar 404 para terceiros', async () => {
      solicitacoesRepo.buscarPorIdCompleta.mockResolvedValue(solicitacaoComRelacoes);

      await expect(service.buscarPorId('usuario-terceiro', solicitacaoBase.id)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('cancelar', () => {
    it('deve cancelar solicitação PENDENTE do organizador e atualizar propostas para RECUSADA', async () => {
      solicitacoesRepo.buscarPorIdCompleta.mockResolvedValue(solicitacaoComRelacoes);

      await service.cancelar(organizadorId, solicitacaoBase.id);

      expect(solicitacoesRepo.executarTransacao).toHaveBeenCalled();
    });

    it('deve lançar 400 se tentar cancelar solicitação já CONTRATADA', async () => {
      solicitacoesRepo.buscarPorIdCompleta.mockResolvedValue({
        ...solicitacaoComRelacoes,
        status: StatusSolicitacao.CONTRATADA,
      });

      await expect(service.cancelar(organizadorId, solicitacaoBase.id)).rejects.toThrow(
        BadRequestException,
      );
    });
  });
});
