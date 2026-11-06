import { BadRequestException, NotFoundException } from '@nestjs/common';
import { RespostasRapidasService } from '../../src/modules/fornecedores/respostas-rapidas/service/respostas-rapidas.service';
import type { RespostasRapidasRepository } from '../../src/modules/fornecedores/respostas-rapidas/repository/respostas-rapidas.repository';
import type { FornecedoresRepository } from '../../src/modules/fornecedores/repository/fornecedores.repository';
import type { PrismaService } from '../../src/shared/prisma/prisma.service';

describe('RespostasRapidasService', () => {
  let service: RespostasRapidasService;
  let repoMock: jest.Mocked<RespostasRapidasRepository>;
  let fornecedoresRepoMock: jest.Mocked<FornecedoresRepository>;
  let prismaMock: jest.Mocked<PrismaService>;

  beforeEach(() => {
    repoMock = {
      contarPorFornecedor: jest.fn(),
      listarPorFornecedor: jest.fn(),
      buscarPorId: jest.fn(),
      criar: jest.fn(),
      atualizar: jest.fn(),
      deletar: jest.fn(),
    } as unknown as jest.Mocked<RespostasRapidasRepository>;

    fornecedoresRepoMock = {
      buscarPorUsuarioId: jest.fn().mockResolvedValue({ id: 'perfil-1', usuarioId: 'user-1' }),
    } as unknown as jest.Mocked<FornecedoresRepository>;

    prismaMock = {
      solicitacao: {
        findUnique: jest.fn(),
      },
    } as unknown as jest.Mocked<PrismaService>;

    service = new RespostasRapidasService(repoMock, fornecedoresRepoMock, prismaMock);
  });

  it('deve impedir criação se fornecedor já atingiu 30 respostas rápidas', async () => {
    repoMock.contarPorFornecedor.mockResolvedValue(30);

    await expect(
      service.criar('user-1', { titulo: 'Nova', texto: 'Texto' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('deve permitir criação se fornecedor tem menos de 30 respostas rápidas', async () => {
    repoMock.contarPorFornecedor.mockResolvedValue(29);
    repoMock.criar.mockResolvedValue({
      id: 'resp-1',
      perfilFornecedorId: 'perfil-1',
      titulo: 'Nova',
      texto: 'Texto',
      criadoEm: new Date(),
      atualizadoEm: new Date(),
    });

    const resultado = await service.criar('user-1', { titulo: 'Nova', texto: 'Texto' });
    expect(resultado.id).toBe('resp-1');
  });

  it('deve lançar NotFoundException em atualizar se resposta pertencer a outro fornecedor (IDOR)', async () => {
    repoMock.buscarPorId.mockResolvedValue({
      id: 'resp-outro',
      perfilFornecedorId: 'outro-perfil',
      titulo: 'Outro',
      texto: 'Outro texto',
      criadoEm: new Date(),
      atualizadoEm: new Date(),
    });

    await expect(
      service.atualizar('user-1', 'resp-outro', { titulo: 'Hack' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('deve lançar NotFoundException em deletar se resposta pertencer a outro fornecedor (IDOR)', async () => {
    repoMock.buscarPorId.mockResolvedValue({
      id: 'resp-outro',
      perfilFornecedorId: 'outro-perfil',
      titulo: 'Outro',
      texto: 'Outro texto',
      criadoEm: new Date(),
      atualizadoEm: new Date(),
    });

    await expect(
      service.deletar('user-1', 'resp-outro'),
    ).rejects.toThrow(NotFoundException);
  });
});
