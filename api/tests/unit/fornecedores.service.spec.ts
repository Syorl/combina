import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  CategoriaServico,
  Prisma,
  StatusAprovacaoFornecedor,
  type PerfilFornecedor,
} from '../../src/generated/prisma/client';
import {
  FornecedoresRepository,
  type FornecedorPublico,
} from '../../src/modules/fornecedores/repository/fornecedores.repository';
import { FornecedoresService } from '../../src/modules/fornecedores/service/fornecedores.service';
import { NotificacoesService } from '../../src/modules/notificacoes/service/notificacoes.service';
import { LocalidadesService } from '../../src/modules/localidades/service/localidades.service';

describe('FornecedoresService', () => {
  let service: FornecedoresService;
  let repository: jest.Mocked<FornecedoresRepository>;
  let notificacoesMock: jest.Mocked<NotificacoesService>;
  let localidadesMock: jest.Mocked<LocalidadesService>;

  const usuarioId = 'fornecedor-user-uuid-1';
  const perfilId = 'perfil-uuid-1';

  const perfilBase: PerfilFornecedor = {
    id: perfilId,
    usuarioId,
    nomeComercial: 'Buffet Delícia',
    descricao: 'Especialista em festas',
    cidade: 'São Paulo',
    uf: 'SP',
    municipioId: 3550308,
    raioAtendimentoKm: 30,
    bairroId: 'bairro-1',
    telefone: '11999999999',
    capacidadePorDia: 1,
    disponivelHoje: true,
    verificado: false,
    logoUrl: null,
    capaUrl: null,
    statusAprovacao: StatusAprovacaoFornecedor.PENDENTE,
    motivoStatus: null,
    aprovadoEm: null,
    criadoEm: new Date(),
    atualizadoEm: new Date(),
  };

  beforeEach(() => {
    repository = {
      buscarPorUsuarioId: jest.fn(),
      buscarPorId: jest.fn(),
      criar: jest.fn(),
      atualizar: jest.fn(),
      listarMarketplace: jest.fn(),
      contarMarketplace: jest.fn(),
      buscarPublicoPorId: jest.fn(),
      listarAdmin: jest.fn(),
      contarAdmin: jest.fn(),
      listarVitrines: jest.fn(),
      listarAvaliacoesPublicas: jest.fn(),
      contarAvaliacoesPublicas: jest.fn(),
    } as unknown as jest.Mocked<FornecedoresRepository>;

    notificacoesMock = {
      notificar: jest.fn().mockResolvedValue({ id: 'notif-1' }),
    } as unknown as jest.Mocked<NotificacoesService>;

    localidadesMock = {
      buscarPorCodigo: jest.fn().mockResolvedValue({
        codigoIbge: 3550308,
        nome: 'São Paulo',
        uf: 'SP',
        latitude: -23.5505,
        longitude: -46.6333,
        capital: true,
      }),
      obterOuCriarBairro: jest.fn().mockResolvedValue({
        id: 'bairro-1',
        nome: 'Jardins',
        municipioId: 3550308,
      }),
      buscarBairroPorId: jest.fn().mockResolvedValue({
        id: 'bairro-1',
        nome: 'Jardins',
        municipioId: 3550308,
      }),
    } as unknown as jest.Mocked<LocalidadesService>;

    service = new FornecedoresService(
      repository,
      notificacoesMock,
      { registrar: jest.fn().mockResolvedValue(undefined), registrarEm: jest.fn().mockResolvedValue(undefined) } as never,
      { publicasDoPerfil: jest.fn().mockResolvedValue([]) } as never,
      localidadesMock,
    );
  });

  describe('atualizarMeuPerfil', () => {
    it('deve criar novo perfil com status PENDENTE se não existir', async () => {
      repository.buscarPorUsuarioId.mockResolvedValue(null);
      repository.criar.mockResolvedValue(perfilBase);

      const resultado = await service.atualizarMeuPerfil(usuarioId, {
        nomeComercial: 'Buffet Delícia',
        descricao: 'Especialista em festas',
        municipioId: 3550308,
        raioAtendimentoKm: 30,
        bairro: 'Jardins',
      });

      expect(resultado).toBeDefined();
      expect(repository.criar).toHaveBeenCalledWith(
        expect.objectContaining({
          usuarioId,
          municipioId: 3550308,
          cidade: 'São Paulo',
          uf: 'SP',
          statusAprovacao: StatusAprovacaoFornecedor.PENDENTE,
        }),
      );
    });

    it('deve voltar status para PENDENTE ao atualizar perfil REJEITADO', async () => {
      const perfilRejeitado: PerfilFornecedor = {
        ...perfilBase,
        statusAprovacao: StatusAprovacaoFornecedor.REJEITADO,
        motivoStatus: 'Documento ilegível',
      };
      repository.buscarPorUsuarioId.mockResolvedValue(perfilRejeitado);
      repository.atualizar.mockResolvedValue({
        ...perfilRejeitado,
        statusAprovacao: StatusAprovacaoFornecedor.PENDENTE,
        motivoStatus: null,
      });

      const resultado = await service.atualizarMeuPerfil(usuarioId, {
        nomeComercial: 'Buffet Delícia Corrigido',
        descricao: 'Especialista em festas',
        municipioId: 3550308,
      });

      expect(repository.atualizar).toHaveBeenCalledWith(
        perfilId,
        expect.objectContaining({
          statusAprovacao: StatusAprovacaoFornecedor.PENDENTE,
          motivoStatus: null,
        }),
      );
      expect(resultado.statusAprovacao).toBe(StatusAprovacaoFornecedor.PENDENTE);
    });

    it('deve impedir que fornecedor SUSPENSO altere seu perfil (ForbiddenException)', async () => {
      const perfilSuspenso: PerfilFornecedor = {
        ...perfilBase,
        statusAprovacao: StatusAprovacaoFornecedor.SUSPENSO,
        motivoStatus: 'Violação dos termos de serviço',
      };
      repository.buscarPorUsuarioId.mockResolvedValue(perfilSuspenso);

      await expect(
        service.atualizarMeuPerfil(usuarioId, {
          nomeComercial: 'Tentativa de Alteração',
          descricao: 'Desc',
          municipioId: 3550308,
        }),
      ).rejects.toThrow(ForbiddenException);

      expect(repository.atualizar).not.toHaveBeenCalled();
    });
  });

  describe('buscarMeuPerfil', () => {
    it('deve retornar perfil do fornecedor logado', async () => {
      repository.buscarPorUsuarioId.mockResolvedValue(perfilBase);

      const resultado = await service.buscarMeuPerfil(usuarioId);
      expect(resultado).toEqual(perfilBase);
    });

    it('deve lançar NotFoundException quando fornecedor não possui perfil', async () => {
      repository.buscarPorUsuarioId.mockResolvedValue(null);

      await expect(service.buscarMeuPerfil(usuarioId)).rejects.toThrow(NotFoundException);
    });
  });

  describe('Marketplace', () => {
    const fornecedorPublico: FornecedorPublico = {
      id: perfilId,
      nomeComercial: 'Buffet Delícia',
      descricao: 'Especialista em festas',
      cidade: 'São Paulo',
      uf: 'SP',
      bairro: 'Jardins',
      raioAtendimentoKm: 30,
      municipioId: 3550308,
      latitude: -23.55,
      longitude: -46.63,
      distanciaKm: null,
      verificado: false,
      logoUrl: null,
      capaUrl: null,
      favorito: false,
      cancelamentosPeloFornecedor: 0,
      notaMedia: null,
      totalAvaliacoes: 0,
      servicos: [
        {
          id: 'servico-1',
          categoria: CategoriaServico.BUFFET,
          titulo: 'Buffet Completo',
          descricao: 'Menu 3 tempos',
          precoBase: new Prisma.Decimal('150.00'),
        },
      ],
    };

    it('deve listar fornecedores aprovados no marketplace', async () => {
      repository.listarMarketplace.mockResolvedValue([fornecedorPublico]);
      repository.contarMarketplace.mockResolvedValue(1);

      const resultado = await service.listarMarketplace({ pagina: 1, porPagina: 10 });

      expect(resultado.dados).toHaveLength(1);
      expect(resultado.dados[0].nomeComercial).toBe('Buffet Delícia');
      expect(resultado.total).toBe(1);
    });

    it('deve buscar dados públicos por id', async () => {
      repository.buscarPublicoPorId.mockResolvedValue(fornecedorPublico);

      const resultado = await service.buscarPublicoPorId(perfilId);
      expect(resultado).toEqual({ ...fornecedorPublico, fotos: [] });
    });

    it('deve lançar NotFoundException se fornecedor não for aprovado ou não existir', async () => {
      repository.buscarPublicoPorId.mockResolvedValue(null);

      await expect(service.buscarPublicoPorId('inexistente')).rejects.toThrow(NotFoundException);
    });
  });

  describe('Admin', () => {
    it('deve aprovar fornecedor e registrar data de aprovação', async () => {
      repository.buscarPorId.mockResolvedValue(perfilBase);
      repository.atualizar.mockResolvedValue({
        ...perfilBase,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        aprovadoEm: new Date(),
        motivoStatus: null,
      });

      const resultado = await service.aprovar(perfilId);

      expect(resultado.statusAprovacao).toBe(StatusAprovacaoFornecedor.APROVADO);
      expect(repository.atualizar).toHaveBeenCalledWith(
        perfilId,
        expect.objectContaining({
          statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
          motivoStatus: null,
        }),
      );
    });

    it('deve rejeitar fornecedor com motivo obrigatório', async () => {
      repository.buscarPorId.mockResolvedValue(perfilBase);
      repository.atualizar.mockResolvedValue({
        ...perfilBase,
        statusAprovacao: StatusAprovacaoFornecedor.REJEITADO,
        motivoStatus: 'CNPJ inválido',
      });

      const resultado = await service.rejeitar(perfilId, 'CNPJ inválido');

      expect(resultado.statusAprovacao).toBe(StatusAprovacaoFornecedor.REJEITADO);
      expect(repository.atualizar).toHaveBeenCalledWith(
        perfilId,
        expect.objectContaining({
          statusAprovacao: StatusAprovacaoFornecedor.REJEITADO,
          motivoStatus: 'CNPJ inválido',
        }),
      );
    });

    it('deve rejeitar tentativa de rejeição sem motivo', async () => {
      await expect(service.rejeitar(perfilId, '')).rejects.toThrow(BadRequestException);
      expect(repository.atualizar).not.toHaveBeenCalled();
    });

    it('deve suspender fornecedor com motivo obrigatório', async () => {
      repository.buscarPorId.mockResolvedValue(perfilBase);
      repository.atualizar.mockResolvedValue({
        ...perfilBase,
        statusAprovacao: StatusAprovacaoFornecedor.SUSPENSO,
        motivoStatus: 'Fraude detectada',
      });

      const resultado = await service.suspender(perfilId, 'Fraude detectada');

      expect(resultado.statusAprovacao).toBe(StatusAprovacaoFornecedor.SUSPENSO);
      expect(repository.atualizar).toHaveBeenCalledWith(
        perfilId,
        expect.objectContaining({
          statusAprovacao: StatusAprovacaoFornecedor.SUSPENSO,
          motivoStatus: 'Fraude detectada',
        }),
      );
    });

    it('deve rejeitar tentativa de suspensão sem motivo', async () => {
      await expect(service.suspender(perfilId, '   ')).rejects.toThrow(BadRequestException);
      expect(repository.atualizar).not.toHaveBeenCalled();
    });
  });

  describe('Vitrines Públicas e Loja Pública', () => {
    it('listarVitrinePublica deve sanitizar campos privados e devolver paginação', async () => {
      repository.listarMarketplace.mockResolvedValue([
        {
          id: perfilId,
          nomeComercial: 'Buffet Delícia',
          descricao: 'Especialista em festas',
          cidade: 'São Paulo',
          uf: 'SP',
          bairro: 'Jardins',
          bairroId: 'bairro-1',
          raioAtendimentoKm: 30,
          municipioId: 3550308,
          latitude: -23.55,
          longitude: -46.63,
          distanciaKm: 5,
          verificado: true,
          logoUrl: 'logo.webp',
          capaUrl: 'capa.webp',
          favorito: true,
          cancelamentosPeloFornecedor: 0,
          notaMedia: 4.8,
          totalAvaliacoes: 10,
          precoAPartirDe: 1200,
          servicos: [
            {
              id: 's-1',
              categoria: CategoriaServico.BUFFET,
              titulo: 'Buffet',
              descricao: 'Buffet completo',
              precoBase: null,
            },
          ],
        },
      ]);
      repository.contarMarketplace.mockResolvedValue(1);

      const res = await service.listarVitrinePublica({ pagina: 1, porPagina: 10 });

      expect(res.total).toBe(1);
      expect(res.dados[0].nomeComercial).toBe('Buffet Delícia');
      expect((res.dados[0] as any).favorito).toBeUndefined();
      expect((res.dados[0] as any).latitude).toBeUndefined();
      expect((res.dados[0] as any).longitude).toBeUndefined();
      expect((res.dados[0] as any).distanciaKm).toBeUndefined();
    });

    it('buscarLojaPublica deve retornar perfil sanitizado', async () => {
      repository.buscarPublicoPorId.mockResolvedValue({
        id: perfilId,
        nomeComercial: 'Buffet Delícia',
        descricao: 'Especialista em festas',
        cidade: 'São Paulo',
        uf: 'SP',
        bairro: 'Jardins',
        bairroId: 'bairro-1',
        raioAtendimentoKm: 30,
        municipioId: 3550308,
        latitude: -23.55,
        longitude: -46.63,
        distanciaKm: null,
        verificado: true,
        logoUrl: null,
        capaUrl: null,
        favorito: false,
        cancelamentosPeloFornecedor: 0,
        notaMedia: 5.0,
        totalAvaliacoes: 2,
        precoAPartirDe: 800,
        servicos: [],
      });

      const res = await service.buscarLojaPublica(perfilId);

      expect(res.id).toBe(perfilId);
      expect((res as any).favorito).toBeUndefined();
      expect((res as any).latitude).toBeUndefined();
      expect((res as any).longitude).toBeUndefined();
    });

    it('listarAvaliacoesPublicas deve retornar avaliações com autor abreviado e paginação', async () => {
      repository.buscarPublicoPorId.mockResolvedValue({
        id: perfilId,
      } as any);
      repository.listarAvaliacoesPublicas.mockResolvedValue([
        {
          id: 'av-1',
          nota: 5,
          qualidade: 5,
          pontualidade: 5,
          comunicacao: 5,
          cumpriuProposta: 5,
          custoBeneficio: 5,
          comentario: 'Muito bom!',
          resposta: null,
          respondidaEm: null,
          criadoEm: new Date(),
          autorNome: 'Carlos S.',
          organizador: {
            primeiroNome: 'Carlos S.',
            nomeAbreviado: 'Carlos S.',
            fotoUrl: null,
          },
        },
      ]);
      repository.contarAvaliacoesPublicas.mockResolvedValue(1);

      const res = await service.listarAvaliacoesPublicas(perfilId, { pagina: 1, porPagina: 10 });

      expect(res.dados).toHaveLength(1);
      expect(res.dados[0].autorNome).toBe('Carlos S.');
    });

    it('listarVitrinesPublicas deve repassar consulta ao repositório', async () => {
      repository.listarVitrines.mockResolvedValue([
        {
          uf: 'SP',
          cidade: 'São Paulo',
          categoria: 'BUFFET',
          bairro: 'Centro',
          totalFornecedores: 2,
        },
      ]);

      const res = await service.listarVitrinesPublicas();
      expect(res).toHaveLength(1);
      expect(res[0].cidade).toBe('São Paulo');
    });
  });
});
