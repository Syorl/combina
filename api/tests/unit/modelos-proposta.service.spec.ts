import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../../src/generated/prisma/client';
import { ModelosPropostaService } from '../../src/modules/fornecedores/modelos-proposta/service/modelos-proposta.service';
import type { ModelosPropostaRepository } from '../../src/modules/fornecedores/modelos-proposta/repository/modelos-proposta.repository';
import type { FornecedoresRepository } from '../../src/modules/fornecedores/repository/fornecedores.repository';

describe('ModelosPropostaService', () => {
  let service: ModelosPropostaService;
  let repoMock: jest.Mocked<ModelosPropostaRepository>;
  let fornecedoresRepoMock: jest.Mocked<FornecedoresRepository>;

  beforeEach(() => {
    repoMock = {
      contarPorFornecedor: jest.fn(),
      listarPorFornecedor: jest.fn(),
      buscarPorId: jest.fn(),
      criar: jest.fn(),
      atualizar: jest.fn(),
      deletar: jest.fn(),
    } as unknown as jest.Mocked<ModelosPropostaRepository>;

    fornecedoresRepoMock = {
      buscarPorUsuarioId: jest.fn().mockResolvedValue({ id: 'perfil-1', usuarioId: 'user-1' }),
    } as unknown as jest.Mocked<FornecedoresRepository>;

    service = new ModelosPropostaService(repoMock, fornecedoresRepoMock);
  });

  it('deve impedir criação se fornecedor já atingiu 20 modelos', async () => {
    repoMock.contarPorFornecedor.mockResolvedValue(20);

    await expect(
      service.criar('user-1', {
        nome: 'Modelo 21',
        itensInclusos: 'Itens',
        valorBase: 1000,
        percentualSinal: 40,
        validadeDias: 15,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('deve criar modelo se fornecedor tiver menos de 20 modelos', async () => {
    repoMock.contarPorFornecedor.mockResolvedValue(10);
    repoMock.criar.mockResolvedValue({
      id: 'mod-1',
      perfilFornecedorId: 'perfil-1',
      nome: 'Modelo Casamento',
      itensInclusos: 'Buffet Completo',
      valorBase: new Prisma.Decimal('5000.00'),
      percentualSinal: 40,
      validadeDias: 15,
      observacoes: 'Bebidas inclusas',
      criadoEm: new Date(),
      atualizadoEm: new Date(),
    });

    const mod = await service.criar('user-1', {
      nome: 'Modelo Casamento',
      itensInclusos: 'Buffet Completo',
      valorBase: 5000,
      percentualSinal: 40,
      validadeDias: 15,
      observacoes: 'Bebidas inclusas',
    });

    expect(mod.id).toBe('mod-1');
  });

  it('deve bloquear IDOR ao buscar por ID se modelo for de outro fornecedor', async () => {
    repoMock.buscarPorId.mockResolvedValue({
      id: 'mod-outro',
      perfilFornecedorId: 'outro-fornecedor',
      nome: 'Modelo Alheio',
      itensInclusos: 'Itens',
      valorBase: new Prisma.Decimal('1000'),
      percentualSinal: 30,
      validadeDias: 7,
      observacoes: null,
      criadoEm: new Date(),
      atualizadoEm: new Date(),
    });

    await expect(service.buscarPorId('user-1', 'mod-outro')).rejects.toThrow(NotFoundException);
  });
});
