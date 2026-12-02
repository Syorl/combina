import { NotFoundException } from '@nestjs/common';
import { CategoriaServico, StatusAprovacaoFornecedor } from '../../src/generated/prisma/client';
import { RecomendacoesRepository } from '../../src/modules/recomendacoes/repository/recomendacoes.repository';
import { RecomendacoesService } from '../../src/modules/recomendacoes/service/recomendacoes.service';

describe('RecomendacoesService (Unitário)', () => {
  let service: RecomendacoesService;
  let repository: jest.Mocked<RecomendacoesRepository>;

  const mockFornecedorBase = {
    id: 'forn-base-1',
    nomeComercial: 'Buffet Delícia',
    descricao: 'Buffet para casamentos e aniversários',
    cidade: 'São Paulo',
    uf: 'SP',
    municipioId: 3550308,
    bairroId: 'bairro-1',
    bairro: { id: 'bairro-1', nome: 'Pinheiros' },
    municipio: { codigoIbge: 3550308, nome: 'São Paulo', uf: 'SP' },
    statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
    servicos: [
      { id: 'srv-1', categoria: CategoriaServico.BUFFET, ativo: true },
    ],
  };

  const mockFornecedorRecomendado1 = {
    id: 'forn-rec-1',
    nomeComercial: 'Bebidas Express',
    descricao: 'Chopp e drinks',
    cidade: 'São Paulo',
    uf: 'SP',
    municipioId: 3550308,
    bairroId: 'bairro-1',
    bairroNome: 'Pinheiros',
    logoUrl: null,
    capaUrl: null,
    verificado: true,
    notaMedia: 4.9,
    totalAvaliacoes: 25,
    categorias: ['BEBIDAS'],
  };

  const mockFornecedorRecomendado2 = {
    id: 'forn-rec-2',
    nomeComercial: 'Flores & Festa Decorações',
    descricao: 'Decoração floral',
    cidade: 'São Paulo',
    uf: 'SP',
    municipioId: 3550308,
    bairroId: 'bairro-1',
    bairroNome: 'Pinheiros',
    logoUrl: null,
    capaUrl: null,
    verificado: true,
    notaMedia: 4.8,
    totalAvaliacoes: 18,
    categorias: ['DECORACAO'],
  };

  beforeEach(() => {
    repository = {
      buscarPerfilPorId: jest.fn(),
      buscarCoocorrenciasContratacao: jest.fn(),
      buscarCoocorrenciasAgora: jest.fn(),
      buscarFornecedoresPorIds: jest.fn(),
      buscarFornecedoresPorCategorias: jest.fn(),
      buscarEventoComCategorias: jest.fn(),
      usuarioAcessaEvento: jest.fn(),
      buscarHistoricoFornecedoresOrganizador: jest.fn(),
      buscarFavoritosOrganizador: jest.fn(),
      buscarItensAgoraPorCategorias: jest.fn(),
    } as unknown as jest.Mocked<RecomendacoesRepository>;

    service = new RecomendacoesService(repository);
  });

  describe('quemContratouTambemContratou', () => {
    it('deve retornar fornecedores contratados juntos nos últimos 180 dias e usar cache de 10 min', async () => {
      repository.buscarPerfilPorId.mockResolvedValue(mockFornecedorBase as any);
      repository.buscarCoocorrenciasContratacao.mockResolvedValue([
        { perfilFornecedorId: 'forn-rec-1', totalEventosJuntos: 5 },
      ]);
      repository.buscarCoocorrenciasAgora.mockResolvedValue([
        { perfilFornecedorId: 'forn-rec-2', totalPedidosJuntos: 3 },
      ]);
      repository.buscarFornecedoresPorIds.mockResolvedValue([
        mockFornecedorRecomendado1,
        mockFornecedorRecomendado2,
      ]);
      repository.buscarFornecedoresPorCategorias.mockResolvedValue([]);

      // Primeira chamada (sem cache)
      const res1 = await service.quemContratouTambemContratou('forn-base-1');
      expect(res1).toHaveProperty('fornecedorBase');
      expect(res1.fornecedorBase.nomeComercial).toBe('Buffet Delícia');
      expect(res1.fornecedoresRecomendados.length).toBeGreaterThanOrEqual(2);
      expect(repository.buscarPerfilPorId).toHaveBeenCalledTimes(1);

      // Segunda chamada imediata (deve usar cache de 10 min)
      const res2 = await service.quemContratouTambemContratou('forn-base-1');
      expect(res2).toEqual(res1);
      expect(repository.buscarPerfilPorId).toHaveBeenCalledTimes(1); // Não chamou de novo
    });

    it('deve rejeitar com NotFoundException se fornecedor não existir ou estiver suspenso/pendente', async () => {
      repository.buscarPerfilPorId.mockResolvedValue(null);

      await expect(service.quemContratouTambemContratou('forn-inexistente')).rejects.toThrow(
        NotFoundException,
      );

      repository.buscarPerfilPorId.mockResolvedValue({
        ...mockFornecedorBase,
        statusAprovacao: StatusAprovacaoFornecedor.PENDENTE,
      } as any);

      await expect(service.quemContratouTambemContratou('forn-pendente')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('deve complementar com categorias complementares se houver poucos coocorrentes', async () => {
      repository.buscarPerfilPorId.mockResolvedValue(mockFornecedorBase as any);
      repository.buscarCoocorrenciasContratacao.mockResolvedValue([]);
      repository.buscarCoocorrenciasAgora.mockResolvedValue([]);
      repository.buscarFornecedoresPorIds.mockResolvedValue([]);
      repository.buscarFornecedoresPorCategorias.mockResolvedValue([
        mockFornecedorRecomendado1,
        mockFornecedorRecomendado2,
      ]);

      const res = await service.quemContratouTambemContratou('forn-base-1');
      expect(res.fornecedoresRecomendados).toHaveLength(2);
      expect(repository.buscarFornecedoresPorCategorias).toHaveBeenCalled();
    });
  });

  describe('recomendarParaEvento', () => {
    it('deve identificar categorias faltantes e sugerir mensagem e fornecedores para completar o evento', async () => {
      const mockEvento = {
        id: 'evento-1',
        nome: 'Casamento Lucas e Mariana',
        cidade: 'São Paulo',
        uf: 'SP',
        municipioId: 3550308,
        bairroId: 'bairro-1',
        contratacoes: [
          {
            perfilFornecedor: {
              servicos: [{ categoria: CategoriaServico.BUFFET }],
            },
          },
        ],
        solicitacoes: [],
      };

      repository.buscarEventoComCategorias.mockResolvedValue(mockEvento as any);
      repository.buscarFornecedoresPorCategorias.mockResolvedValue([
        mockFornecedorRecomendado1,
        mockFornecedorRecomendado2,
      ]);

      repository.usuarioAcessaEvento.mockResolvedValue(true);
      const res = await service.recomendarParaEvento('evento-1', { id: 'org-1', perfil: 'ORGANIZADOR' });
      expect(res.categoriasContratadas).toContain(CategoriaServico.BUFFET);
      expect(res.categoriasFaltando).toContain(CategoriaServico.BEBIDAS);
      expect(res.mensagem).toContain('Complete seu evento: falta');
      expect(res.fornecedoresSugeridos).toHaveLength(2);
    });

    it('responde 404 a quem não é dono nem membro, sem consultar o evento', async () => {
      repository.usuarioAcessaEvento.mockResolvedValue(false);
      await expect(
        service.recomendarParaEvento('evento-1', { id: 'intruso', perfil: 'ORGANIZADOR' }),
      ).rejects.toThrow('Evento não encontrado.');
      expect(repository.buscarEventoComCategorias).not.toHaveBeenCalled();
    });
  });

  describe('recomendarComplementosAgora', () => {
    it('deve sugerir GELO_CARVAO e BEBIDA quando a categoria for COMIDA', async () => {
      repository.buscarItensAgoraPorCategorias.mockResolvedValue([
        {
          id: 'item-1',
          nome: 'Saco de Gelo 5kg',
          preco: 15.0,
          categoria: 'GELO_CARVAO',
          perfilFornecedor: {
            id: 'forn-gelo',
            nomeComercial: 'Gelo & Cia',
            bairroId: 'b-1',
            bairro: { nome: 'Pinheiros' },
          },
        },
      ] as any);

      const res = await service.recomendarComplementosAgora({ categoria: 'COMIDA' });
      expect(res.categoriasComplementares).toContain('GELO_CARVAO');
      expect(res.categoriasComplementares).toContain('BEBIDA');
      expect(res.itens).toHaveLength(1);
      expect(res.itens[0].nome).toBe('Saco de Gelo 5kg');
    });
  });

  describe('obterPecaDeNovo e obterFavoritosPerto', () => {
    it('obterPecaDeNovo deve retornar fornecedores do histórico do organizador', async () => {
      repository.buscarHistoricoFornecedoresOrganizador.mockResolvedValue(['forn-rec-1']);
      repository.buscarFornecedoresPorIds.mockResolvedValue([mockFornecedorRecomendado1]);

      const res = await service.obterPecaDeNovo('org-1');
      expect(res).toHaveLength(1);
      expect(res[0].id).toBe('forn-rec-1');
    });

    it('obterFavoritosPerto deve retornar lista de favoritos formatados', async () => {
      repository.buscarFavoritosOrganizador.mockResolvedValue([mockFornecedorRecomendado2]);

      const res = await service.obterFavoritosPerto('org-1');
      expect(res).toHaveLength(1);
      expect(res[0].nomeComercial).toBe('Flores & Festa Decorações');
    });
  });
});
