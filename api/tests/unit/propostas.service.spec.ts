import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusEvento,
  StatusProposta,
  StatusSolicitacao,
  type Proposta,
} from '../../src/generated/prisma/client';
import {
  PropostasRepository,
  type PropostaComRelacoes,
} from '../../src/modules/propostas/repository/propostas.repository';
import { PropostasService } from '../../src/modules/propostas/service/propostas.service';
import { SolicitacoesRepository } from '../../src/modules/solicitacoes/repository/solicitacoes.repository';
import { FornecedoresRepository } from '../../src/modules/fornecedores/repository/fornecedores.repository';
import { AgendaFornecedorService } from '../../src/modules/fornecedores/service/agenda-fornecedor.service';
import { NotificacoesService } from '../../src/modules/notificacoes/service/notificacoes.service';

describe('PropostasService', () => {
  let service: PropostasService;
  let propostasRepo: jest.Mocked<PropostasRepository>;
  let solicitacoesRepo: jest.Mocked<SolicitacoesRepository>;
  let fornecedoresRepo: jest.Mocked<FornecedoresRepository>;
  let agendaService: jest.Mocked<AgendaFornecedorService>;
  let notificacoesService: jest.Mocked<NotificacoesService>;

  const organizadorId = 'organizador-uuid-1';
  const fornecedorUsuarioId = 'fornecedor-user-uuid-1';
  const fornecedorId = 'fornecedor-perfil-uuid-1';
  const solicitacaoId = 'solicitacao-uuid-1';
  const propostaId = 'proposta-uuid-1';

  const dataEventoFutura = new Date(Date.now() + 86400000 * 30);
  const dataValidadeFutura = new Date(Date.now() + 86400000 * 10);

  const propostaComRelacoes: any = {
    id: propostaId,
    solicitacaoId,
    valor: new Prisma.Decimal('3500.00'),
    descricao: 'Proposta de Buffet Completo',
    validaAte: dataValidadeFutura,
    status: StatusProposta.ENVIADA,
    criadoEm: new Date(),
    atualizadoEm: new Date(),
    solicitacao: {
      id: solicitacaoId,
      eventoId: 'evento-uuid-1',
      perfilFornecedorId: fornecedorId,
      servicoId: null,
      mensagem: 'Mensagem',
      status: StatusSolicitacao.PENDENTE,
      motivoRecusa: null,
      criadoEm: new Date(),
      atualizadoEm: new Date(),
      evento: {
        id: 'evento-uuid-1',
        organizadorId,
        nome: 'Evento Teste',
        descricao: null,
        data: dataEventoFutura,
        cidade: 'SP',
        uf: 'SP',
        endereco: null,
        convidadosEstimados: 100,
        status: StatusEvento.ATIVO,
        criadoEm: new Date(),
        atualizadoEm: new Date(),
        organizador: {
          id: organizadorId,
          nome: 'Nome Organizador',
          email: 'org@teste.com',
        },
      },
      perfilFornecedor: {
        id: fornecedorId,
        usuarioId: fornecedorUsuarioId,
        nomeComercial: 'Buffet Delícia',
        descricao: 'Buffet',
        cidade: 'SP',
        uf: 'SP',
        telefone: null,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        motivoStatus: null,
        aprovadoEm: new Date(),
        criadoEm: new Date(),
        atualizadoEm: new Date(),
      },
    },
  };

  beforeEach(() => {
    propostasRepo = {
      criar: jest.fn(),
      buscarPorId: jest.fn(),
      buscarPorIdCompleta: jest.fn(),
      listarPorSolicitacao: jest.fn(),
      substituirEnviadas: jest.fn(),
      executarTransacao: jest.fn().mockImplementation((fn: (tx: any) => any) =>
        fn({
          proposta: {
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
            update: jest.fn().mockResolvedValue({ ...propostaComRelacoes, status: StatusProposta.RECUSADA }),
          },
          solicitacao: { update: jest.fn().mockResolvedValue(propostaComRelacoes.solicitacao) },
          contratacao: {
            create: jest.fn().mockResolvedValue({
              id: 'contratacao-uuid-1',
              propostaId,
              eventoId: 'evento-uuid-1',
              perfilFornecedorId: fornecedorId,
              valor: new Prisma.Decimal('3500.00'),
              status: StatusContratacao.ATIVA,
            }),
            findUniqueOrThrow: jest.fn().mockResolvedValue({
              id: 'contratacao-uuid-1',
              status: StatusContratacao.ATIVA,
              valor: new Prisma.Decimal('3500.00'),
              pagamentos: [{ id: 'pag-1', status: 'PAGO' }],
            }),
          },
          pagamento: { create: jest.fn().mockResolvedValue({ id: 'pag-1' }) },
        }),
      ),
    } as unknown as jest.Mocked<PropostasRepository>;

    solicitacoesRepo = {
      buscarPorIdCompleta: jest.fn(),
    } as unknown as jest.Mocked<SolicitacoesRepository>;

    fornecedoresRepo = {
      buscarPorUsuarioId: jest.fn().mockImplementation(async (id: string) =>
        id === fornecedorUsuarioId ? (propostaComRelacoes.solicitacao.perfilFornecedor as any) : null,
      ),
    } as unknown as jest.Mocked<FornecedoresRepository>;

    notificacoesService = {
      notificar: jest.fn().mockResolvedValue({ id: 'notif-1' }),
    } as unknown as jest.Mocked<NotificacoesService>;

    agendaService = {
      verificarDisponibilidade: jest.fn().mockResolvedValue({
        disponivel: true,
        capacidadePorDia: 1,
        totalOcupado: 0,
        motivo: null,
      }),
    } as unknown as jest.Mocked<AgendaFornecedorService>;

    service = new PropostasService(
      propostasRepo,
      solicitacoesRepo,
      fornecedoresRepo,
      agendaService,
      notificacoesService,
      { registrar: jest.fn().mockResolvedValue(undefined), registrarEm: jest.fn().mockResolvedValue(undefined) } as never,
      {} as never,
    );
  });

  describe('criar', () => {
    it('deve criar proposta e substituir anterior em transação', async () => {
      solicitacoesRepo.buscarPorIdCompleta.mockResolvedValue(propostaComRelacoes.solicitacao as any);
      propostasRepo.criar.mockResolvedValue(propostaComRelacoes);

      const res = await service.criar(fornecedorUsuarioId, solicitacaoId, {
        valor: 3500,
        descricao: 'Buffet Ouro',
        validaAte: dataValidadeFutura.toISOString(),
      });

      expect(res).toBeDefined();
      expect(propostasRepo.executarTransacao).toHaveBeenCalled();
    });

    it('deve lançar 400 se validade da proposta for posterior à data do evento', async () => {
      solicitacoesRepo.buscarPorIdCompleta.mockResolvedValue(propostaComRelacoes.solicitacao as any);
      const dataAposEvento = new Date(dataEventoFutura.getTime() + 86400000).toISOString();

      await expect(
        service.criar(fornecedorUsuarioId, solicitacaoId, {
          valor: 3500,
          descricao: 'Buffet',
          validaAte: dataAposEvento,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('aceitar', () => {
    it('deve aceitar proposta e gerar contratação com pagamento simulado', async () => {
      propostasRepo.buscarPorIdCompleta.mockResolvedValue(propostaComRelacoes);

      const contratacao = await service.aceitar(organizadorId, propostaId);

      expect(contratacao).toBeDefined();
      expect(propostasRepo.executarTransacao).toHaveBeenCalled();
    });

    it('deve lançar 409 se a proposta não puder ser atualizada devido a concorrência', async () => {
      propostasRepo.buscarPorIdCompleta.mockResolvedValue(propostaComRelacoes);
      propostasRepo.executarTransacao.mockImplementationOnce((fn: (tx: any) => any) =>
        fn({
          proposta: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
        }),
      );

      await expect(service.aceitar(organizadorId, propostaId)).rejects.toThrow(ConflictException);
    });

    it('deve lançar 400 se a proposta estiver vencida', async () => {
      propostasRepo.buscarPorIdCompleta.mockResolvedValue({
        ...propostaComRelacoes,
        validaAte: new Date(Date.now() - 86400000), // ontem
      });

      await expect(service.aceitar(organizadorId, propostaId)).rejects.toThrow(BadRequestException);
    });
  });

  describe('recusar', () => {
    it('deve recusar proposta com status ENVIADA', async () => {
      propostasRepo.buscarPorIdCompleta.mockResolvedValue(propostaComRelacoes);

      const res = await service.recusar(organizadorId, propostaId);

      expect(res.status).toBe(StatusProposta.RECUSADA);
    });

    it('deve lançar 400 se a proposta não estiver ENVIADA', async () => {
      propostasRepo.buscarPorIdCompleta.mockResolvedValue({
        ...propostaComRelacoes,
        status: StatusProposta.ACEITA,
      });

      await expect(service.recusar(organizadorId, propostaId)).rejects.toThrow(BadRequestException);
    });
  });
});
