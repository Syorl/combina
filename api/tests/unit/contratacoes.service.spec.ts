import { NotFoundException } from '@nestjs/common';
import {
  PerfilUsuario,
  Prisma,
  StatusContratacao,
  StatusPagamento,
  TipoPagamento,
  ModoPagamento,
} from '../../src/generated/prisma/client';
import {
  ContratacoesRepository,
  type ContratacaoComRelacoes,
} from '../../src/modules/contratacoes/repository/contratacoes.repository';
import { ContratacoesService } from '../../src/modules/contratacoes/service/contratacoes.service';
import { FornecedoresRepository } from '../../src/modules/fornecedores/repository/fornecedores.repository';

describe('ContratacoesService', () => {
  let service: ContratacoesService;
  let contratacoesRepo: jest.Mocked<ContratacoesRepository>;
  let fornecedoresRepo: jest.Mocked<FornecedoresRepository>;

  const organizadorId = 'organizador-uuid-1';
  const fornecedorUsuarioId = 'fornecedor-user-uuid-1';
  const fornecedorId = 'fornecedor-perfil-uuid-1';
  const contratacaoId = 'contratacao-uuid-1';

  const contratacaoBase: ContratacaoComRelacoes = {
    id: contratacaoId,
    propostaId: 'proposta-uuid-1',
    eventoId: 'evento-uuid-1',
    perfilFornecedorId: fornecedorId,
    valor: new Prisma.Decimal('5000.00'),
    status: StatusContratacao.ATIVA,
    criadoEm: new Date(),
    atualizadoEm: new Date(),
    evento: {
      id: 'evento-uuid-1',
      organizadorId,
      nome: 'Casamento',
      descricao: null,
      data: new Date(Date.now() + 86400000 * 30),
      cidade: 'SP',
      uf: 'SP',
      endereco: null,
      convidadosEstimados: 200,
      status: 'ATIVO',
      criadoEm: new Date(),
      atualizadoEm: new Date(),
    } as any,
    perfilFornecedor: {
      id: fornecedorId,
      usuarioId: fornecedorUsuarioId,
      nomeComercial: 'Decorações Flor',
      descricao: 'Decoração',
      cidade: 'SP',
      uf: 'SP',
      telefone: null,
      statusAprovacao: 'APROVADO',
      motivoStatus: null,
      aprovadoEm: new Date(),
      criadoEm: new Date(),
      atualizadoEm: new Date(),
    } as any,
    proposta: {
      id: 'proposta-uuid-1',
      solicitacaoId: 'solicitacao-uuid-1',
      valor: new Prisma.Decimal('5000.00'),
      descricao: 'Decoração Completa',
      validaAte: new Date(),
      status: 'ACEITA',
      criadoEm: new Date(),
      atualizadoEm: new Date(),
    } as any,
    pagamentos: [
      {
        id: 'pagamento-uuid-1',
        contratacaoId,
        tipo: TipoPagamento.PAGAMENTO,
        valor: new Prisma.Decimal('5000.00'),
        status: StatusPagamento.PAGO,
        modo: ModoPagamento.SIMULADO,
        criadoEm: new Date(),
      },
    ],
  };

  beforeEach(() => {
    contratacoesRepo = {
      buscarPorIdComDonos: jest.fn(),
      listarPorOrganizador: jest.fn(),
      contarPorOrganizador: jest.fn(),
      listarPorFornecedor: jest.fn(),
      contarPorFornecedor: jest.fn(),
    } as unknown as jest.Mocked<ContratacoesRepository>;

    fornecedoresRepo = {
      buscarPorUsuarioId: jest.fn(),
    } as unknown as jest.Mocked<FornecedoresRepository>;

    service = new ContratacoesService(
      contratacoesRepo,
      fornecedoresRepo,
      {} as any,
      { notificar: jest.fn() } as any,
      { registrar: jest.fn(), registrarEm: jest.fn() } as any,
    );
  });

  describe('listar', () => {
    it('deve listar contratações do organizador', async () => {
      contratacoesRepo.listarPorOrganizador.mockResolvedValue([contratacaoBase]);
      contratacoesRepo.contarPorOrganizador.mockResolvedValue(1);

      const res = await service.listar(organizadorId, PerfilUsuario.ORGANIZADOR, {
        pagina: 1,
        porPagina: 10,
      });

      expect(res.dados).toHaveLength(1);
      expect(res.total).toBe(1);
    });

    it('deve listar contratações do fornecedor', async () => {
      fornecedoresRepo.buscarPorUsuarioId.mockResolvedValue({ id: fornecedorId } as any);
      contratacoesRepo.listarPorFornecedor.mockResolvedValue([contratacaoBase]);
      contratacoesRepo.contarPorFornecedor.mockResolvedValue(1);

      const res = await service.listar(fornecedorUsuarioId, PerfilUsuario.FORNECEDOR, {
        pagina: 1,
        porPagina: 10,
      });

      expect(res.dados).toHaveLength(1);
      expect(res.total).toBe(1);
    });
  });

  describe('buscarPorId', () => {
    it('deve retornar contratação para o organizador', async () => {
      contratacoesRepo.buscarPorIdComDonos.mockResolvedValue(contratacaoBase);

      const res = await service.buscarPorId(organizadorId, contratacaoId);
      expect(res.pagamentos).toHaveLength(1);
      expect(res.evento).not.toHaveProperty('organizadorId');
      expect(res.perfilFornecedor).not.toHaveProperty('usuarioId');
    });

    it('deve retornar contratação para o fornecedor', async () => {
      contratacoesRepo.buscarPorIdComDonos.mockResolvedValue(contratacaoBase);

      const res = await service.buscarPorId(fornecedorUsuarioId, contratacaoId);
      expect(res.id).toBe(contratacaoId);
      expect(res.evento).not.toHaveProperty('organizadorId');
      expect(res.perfilFornecedor).not.toHaveProperty('usuarioId');
    });

    it('deve lançar 404 para terceiro', async () => {
      contratacoesRepo.buscarPorIdComDonos.mockResolvedValue(contratacaoBase);

      await expect(service.buscarPorId('usuario-terceiro', contratacaoId)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
