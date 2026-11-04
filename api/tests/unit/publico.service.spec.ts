import { Test, TestingModule } from '@nestjs/testing';
import { PublicoService } from '../../src/modules/publico/service/publico.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';

describe('PublicoService', () => {
  let service: PublicoService;
  let prisma: {
    perfilFornecedor: {
      count: jest.Mock;
      groupBy: jest.Mock;
    };
    servico: {
      groupBy: jest.Mock;
    };
    contratacao: {
      count: jest.Mock;
    };
  };

  beforeEach(async () => {
    prisma = {
      perfilFornecedor: {
        count: jest.fn().mockResolvedValue(12),
        groupBy: jest.fn().mockResolvedValue([{ cidade: 'São Paulo', uf: 'SP' }, { cidade: 'Campinas', uf: 'SP' }]),
      },
      servico: {
        groupBy: jest.fn().mockResolvedValue([{ categoria: 'BUFFET' }, { categoria: 'FOTOGRAFIA' }]),
      },
      contratacao: {
        count: jest.fn().mockResolvedValue(45),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PublicoService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<PublicoService>(PublicoService);
  });

  it('retorna agregados calculados a partir do banco de dados', async () => {
    const estatisticas = await service.obterEstatisticas();

    expect(estatisticas).toEqual({
      fornecedoresAprovados: 12,
      cidadesAtendidas: 2,
      categorias: 2,
      eventosRealizados: 45,
    });
    expect(prisma.perfilFornecedor.count).toHaveBeenCalledTimes(1);
  });

  it('usa cache em memória por até 10 minutos', async () => {
    const primeira = await service.obterEstatisticas();
    expect(primeira.fornecedoresAprovados).toBe(12);
    expect(prisma.perfilFornecedor.count).toHaveBeenCalledTimes(1);

    // Segunda chamada deve usar o cache sem tocar no prisma novamente
    const segunda = await service.obterEstatisticas();
    expect(segunda).toEqual(primeira);
    expect(prisma.perfilFornecedor.count).toHaveBeenCalledTimes(1);

    // Forçar atualização invalida cache e chama prisma
    service.limparCache();
    await service.obterEstatisticas();
    expect(prisma.perfilFornecedor.count).toHaveBeenCalledTimes(2);
  });
});
