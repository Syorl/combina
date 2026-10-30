import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import {
  PapelAvaliacao,
  StatusAprovacaoFornecedor,
  StatusContratacao,
} from '../../src/generated/prisma/client';
import { AvaliacoesRepository } from '../../src/modules/avaliacoes/repository/avaliacoes.repository';
import { AvaliacoesService } from '../../src/modules/avaliacoes/service/avaliacoes.service';
import { FornecedoresRepository } from '../../src/modules/fornecedores/repository/fornecedores.repository';
import { PrismaService } from '../../src/shared/prisma/prisma.service';

describe('AvaliacoesService', () => {
  let service: AvaliacoesService;
  let avaliacoesRepo: jest.Mocked<AvaliacoesRepository>;
  let fornecedoresRepo: jest.Mocked<FornecedoresRepository>;
  let prismaMock: any;

  const organizadorId = 'org-uuid-1';
  const fornecedorUsuarioId = 'forn-user-uuid-1';
  const fornecedorId = 'forn-perfil-uuid-1';
  const terceiroId = 'terceiro-uuid-1';
  const contratacaoId = 'contratacao-uuid-1';

  const contratacaoPassadaAtiva = {
    id: contratacaoId,
    status: StatusContratacao.ATIVA,
    evento: {
      organizadorId,
      data: new Date(Date.now() - 24 * 3600 * 1000), // evento ontem
    },
    perfilFornecedor: {
      usuarioId: fornecedorUsuarioId,
    },
  };

  beforeEach(() => {
    avaliacoesRepo = {
      criar: jest.fn().mockImplementation((dados: any) => Promise.resolve({ id: 'aval-1', ...dados })),
      buscarPorContratacaoEAutor: jest.fn().mockResolvedValue(null),
      listarPorFornecedor: jest.fn().mockResolvedValue([]),
      contarPorFornecedor: jest.fn().mockResolvedValue(0),
      obterStatsOrganizador: jest.fn().mockResolvedValue({ notaMedia: null, totalAvaliacoes: 0 }),
    } as unknown as jest.Mocked<AvaliacoesRepository>;

    fornecedoresRepo = {
      buscarPorId: jest.fn(),
    } as unknown as jest.Mocked<FornecedoresRepository>;

    prismaMock = {
      contratacao: {
        findUnique: jest.fn().mockResolvedValue(contratacaoPassadaAtiva),
      },
    };

    service = new AvaliacoesService(
      avaliacoesRepo,
      fornecedoresRepo,
      prismaMock as unknown as PrismaService,
    );
  });

  describe('criar', () => {
    it('organizador pode avaliar após evento com autor deduzido como ORGANIZADOR', async () => {
      const res = await service.criar(organizadorId, contratacaoId, {
        nota: 5,
        comentario: 'Serviço excelente!',
      });

      expect(res).toBeDefined();
      expect(avaliacoesRepo.criar).toHaveBeenCalledWith(
        expect.objectContaining({
          contratacaoId,
          autor: PapelAvaliacao.ORGANIZADOR,
          nota: 5,
          comentario: 'Serviço excelente!',
        }),
      );
    });

    it('fornecedor pode avaliar após evento com autor deduzido como FORNECEDOR', async () => {
      const res = await service.criar(fornecedorUsuarioId, contratacaoId, {
        nota: 4,
      });

      expect(res).toBeDefined();
      expect(avaliacoesRepo.criar).toHaveBeenCalledWith(
        expect.objectContaining({
          contratacaoId,
          autor: PapelAvaliacao.FORNECEDOR,
          nota: 4,
          comentario: null,
        }),
      );
    });

    it('terceiro recebe 404 ao tentar avaliar', async () => {
      await expect(
        service.criar(terceiroId, contratacaoId, { nota: 5 }),
      ).rejects.toThrow(NotFoundException);
    });

    it('não pode avaliar antes da data do evento (lança 400)', async () => {
      prismaMock.contratacao.findUnique.mockResolvedValue({
        ...contratacaoPassadaAtiva,
        evento: {
          ...contratacaoPassadaAtiva.evento,
          data: new Date(Date.now() + 24 * 3600 * 1000), // evento amanhã
        },
      });

      await expect(
        service.criar(organizadorId, contratacaoId, { nota: 5 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('não pode avaliar contratação cancelada (lança 400)', async () => {
      prismaMock.contratacao.findUnique.mockResolvedValue({
        ...contratacaoPassadaAtiva,
        status: StatusContratacao.CANCELADA,
      });

      await expect(
        service.criar(organizadorId, contratacaoId, { nota: 5 }),
      ).rejects.toThrow(BadRequestException);
    });

    it('não pode avaliar mais de uma vez pelo mesmo lado (lança 409)', async () => {
      avaliacoesRepo.buscarPorContratacaoEAutor.mockResolvedValue({
        id: 'aval-existente',
        contratacaoId,
        autor: PapelAvaliacao.ORGANIZADOR,
        nota: 5 as any,
        comentario: null,
        criadoEm: new Date(),
      } as any);

      await expect(
        service.criar(organizadorId, contratacaoId, { nota: 5 }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('listarPorFornecedor', () => {
    it('deve retornar avaliações se o fornecedor for APROVADO', async () => {
      fornecedoresRepo.buscarPorId.mockResolvedValue({
        id: fornecedorId,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      } as any);

      avaliacoesRepo.listarPorFornecedor.mockResolvedValue([
        {
          id: 'aval-1',
          nota: 5,
          comentario: 'Muito bom',
          criadoEm: new Date(),
          organizador: { primeiroNome: 'Maria' },
        } as any,
      ]);
      avaliacoesRepo.contarPorFornecedor.mockResolvedValue(1);

      const res = await service.listarPorFornecedor(fornecedorId, { pagina: 1, porPagina: 10 });
      expect(res.dados).toHaveLength(1);
      expect(res.dados[0].organizador.primeiroNome).toBe('Maria');
    });

    it('deve lançar 404 se o fornecedor não existir ou não estiver APROVADO', async () => {
      fornecedoresRepo.buscarPorId.mockResolvedValue({
        id: fornecedorId,
        statusAprovacao: StatusAprovacaoFornecedor.PENDENTE,
      } as any);

      await expect(
        service.listarPorFornecedor(fornecedorId, { pagina: 1, porPagina: 10 }),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
