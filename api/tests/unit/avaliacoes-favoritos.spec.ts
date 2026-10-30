import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PapelAvaliacao, StatusAprovacaoFornecedor, StatusContratacao, StatusProposta } from '../../src/generated/prisma/client';
import { AvaliacoesRepository } from '../../src/modules/avaliacoes/repository/avaliacoes.repository';
import { AvaliacoesService } from '../../src/modules/avaliacoes/service/avaliacoes.service';
import { FavoritosRepository } from '../../src/modules/favoritos/repository/favoritos.repository';
import { FavoritosService } from '../../src/modules/favoritos/service/favoritos.service';
import { FornecedoresRepository } from '../../src/modules/fornecedores/repository/fornecedores.repository';
import { NotificacoesService } from '../../src/modules/notificacoes/service/notificacoes.service';
import { PropostasService } from '../../src/modules/propostas/service/propostas.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';

describe('Avaliações e Favoritos (Testes Unitários)', () => {
  describe('AvaliacoesService — 5 critérios e Double-Blind', () => {
    let service: AvaliacoesService;
    let avaliacoesRepo: jest.Mocked<AvaliacoesRepository>;
    let notificacoesService: jest.Mocked<NotificacoesService>;
    let prismaMock: any;

    const orgId = 'org-1';
    const fornUserId = 'forn-user-1';
    const contratacaoId = 'contratacao-1';

    beforeEach(() => {
      avaliacoesRepo = {
        criar: jest.fn().mockImplementation((dados: any) => Promise.resolve({ id: 'aval-1', ...dados })),
        buscarPorId: jest.fn(),
        buscarPorContratacaoEAutor: jest.fn().mockResolvedValue(null),
        buscarPorContratacao: jest.fn().mockResolvedValue([]),
        atualizar: jest.fn().mockImplementation((id: string, dados: any) => Promise.resolve({ id, ...dados })),
        buscarExpiradasParaRevelar: jest.fn().mockResolvedValue([]),
        listarPorFornecedor: jest.fn().mockResolvedValue([]),
        contarPorFornecedor: jest.fn().mockResolvedValue(0),
        obterIndicadoresFornecedor: jest.fn().mockResolvedValue({
          notaMedia: 4.8,
          totalAvaliacoes: 5,
          percentualRecomendacao: 100,
          mediasPorCriterio: { qualidade: 5, pontualidade: 4.8, comunicacao: 5, cumpriuProposta: 4.8, custoBeneficio: 4.6 },
          distribuicaoNotas: { estrela5: 4, estrela4: 1, estrela3: 0, estrela2: 0, estrela1: 0 },
          seloExcelencia: true,
        }),
      } as unknown as jest.Mocked<AvaliacoesRepository>;

      notificacoesService = {
        notificar: jest.fn().mockResolvedValue({} as any),
      } as unknown as jest.Mocked<NotificacoesService>;

      prismaMock = {
        contratacao: {
          findUnique: jest.fn().mockResolvedValue({
            id: contratacaoId,
            status: StatusContratacao.ATIVA,
            evento: {
              organizadorId: orgId,
              data: new Date(Date.now() - 24 * 3600 * 1000), // evento já ocorreu
              nome: 'Casamento Teste',
            },
            perfilFornecedor: {
              id: 'perfil-1',
              usuarioId: fornUserId,
              nomeComercial: 'Buffet Master',
            },
          }),
        },
        $transaction: jest.fn().mockImplementation(async (cb: any) => cb(prismaMock)),
      };

      service = new AvaliacoesService(
        avaliacoesRepo,
        {} as FornecedoresRepository,
        prismaMock as unknown as PrismaService,
        notificacoesService,
      );
    });

    it('deve calcular a média dos 5 critérios com 1 casa decimal', async () => {
      // (5 + 4 + 5 + 4 + 3) / 5 = 21 / 5 = 4.2
      const res = await service.criar(orgId, contratacaoId, {
        qualidade: 5,
        pontualidade: 4,
        comunicacao: 5,
        cumpriuProposta: 4,
        custoBeneficio: 3,
        comentario: 'Muito bom!',
      });

      expect(res.nota).toBe(4.2);
      expect(res.revelada).toBe(false);
      expect(res.ocultaAte).toBeInstanceOf(Date);
      expect(notificacoesService.notificar).toHaveBeenCalledWith(
        expect.objectContaining({
          usuarioId: fornUserId,
          tipo: 'AVALIACAO_RECEBIDA',
        }),
        expect.anything(),
      );
    });

    it('quando a 2ª parte avalia, ambas as avaliações são reveladas simultaneamente', async () => {
      // Mock que o organizador já avaliou, mas o fornecedor ainda não
      avaliacoesRepo.buscarPorContratacaoEAutor.mockImplementation(async (_cId, a) => {
        if (a === PapelAvaliacao.ORGANIZADOR) {
          return {
            id: 'aval-org',
            contratacaoId,
            autor: PapelAvaliacao.ORGANIZADOR,
            nota: 4.8 as any,
            revelada: false,
          } as any;
        }
        return null;
      });

      // Agora o fornecedor avalia
      const res = await service.criar(fornUserId, contratacaoId, {
        qualidade: 5,
        pontualidade: 5,
        comunicacao: 5,
        cumpriuProposta: 5,
        custoBeneficio: 5,
      });

      expect(res.revelada).toBe(true);
      expect(res.reveladaEm).toBeInstanceOf(Date);
      expect(res.ocultaAte).toBeNull();
      // Avaliação da 1ª parte também foi revelada
      expect(avaliacoesRepo.atualizar).toHaveBeenCalledWith(
        'aval-org',
        expect.objectContaining({ revelada: true }),
      );
      // Notifica ambas as partes
      expect(notificacoesService.notificar).toHaveBeenCalledWith(
        expect.objectContaining({ usuarioId: orgId, tipo: 'AVALIACOES_REVELADAS' }),
        expect.anything(),
      );
      expect(notificacoesService.notificar).toHaveBeenCalledWith(
        expect.objectContaining({ usuarioId: fornUserId, tipo: 'AVALIACOES_REVELADAS' }),
        expect.anything(),
      );
    });

    it('fornecedor pode responder à avaliação pública do organizador', async () => {
      avaliacoesRepo.buscarPorId.mockResolvedValueOnce({
        id: 'aval-1',
        autor: PapelAvaliacao.ORGANIZADOR,
        revelada: true,
        resposta: null,
        contratacao: {
          id: contratacaoId,
          perfilFornecedor: { usuarioId: fornUserId },
          evento: { id: 'evt-1', organizadorId: orgId, nome: 'Festa' },
        },
      } as any);

      const res = await service.responder(fornUserId, 'aval-1', { resposta: 'Muito obrigado pelo feedback!' });
      expect(res).toBeDefined();
      expect(avaliacoesRepo.atualizar).toHaveBeenCalledWith('aval-1', {
        resposta: 'Muito obrigado pelo feedback!',
        respondidaEm: expect.any(Date),
      });
      expect(notificacoesService.notificar).toHaveBeenCalledWith(
        expect.objectContaining({ usuarioId: orgId, tipo: 'AVALIACAO_RESPONDIDA' }),
      );
    });

    it('não permite responder se não for o fornecedor contratado', async () => {
      avaliacoesRepo.buscarPorId.mockResolvedValueOnce({
        id: 'aval-1',
        autor: PapelAvaliacao.ORGANIZADOR,
        revelada: true,
        resposta: null,
        contratacao: {
          id: contratacaoId,
          perfilFornecedor: { usuarioId: fornUserId },
          evento: { id: 'evt-1', organizadorId: orgId, nome: 'Festa' },
        },
      } as any);

      await expect(service.responder('outro-usuario', 'aval-1', { resposta: 'Teste' })).rejects.toThrow(
        NotFoundException,
      );
    });

    it('cron diário revela avaliações expiradas de 14 dias', async () => {
      avaliacoesRepo.buscarExpiradasParaRevelar.mockResolvedValueOnce([
        {
          id: 'aval-expirada',
          contratacao: {
            id: contratacaoId,
            evento: { organizadorId: orgId, nome: 'Festa' },
            perfilFornecedor: { usuarioId: fornUserId },
          },
        } as any,
      ]);

      const total = await service.revelarAvaliacoesExpiradas();
      expect(total).toBe(1);
      expect(avaliacoesRepo.atualizar).toHaveBeenCalledWith(
        'aval-expirada',
        expect.objectContaining({ revelada: true, ocultaAte: null }),
        expect.anything(),
      );
    });
  });

  describe('FavoritosService — Idempotência e Isolamento', () => {
    let service: FavoritosService;
    let repo: jest.Mocked<FavoritosRepository>;
    let prismaMock: any;

    beforeEach(() => {
      repo = {
        buscarExistente: jest.fn().mockResolvedValue(null),
        criar: jest.fn().mockImplementation((dados: any) => Promise.resolve({ id: 'fav-1', ...dados })),
        remover: jest.fn().mockResolvedValue(1),
        listar: jest.fn().mockResolvedValue([]),
        contar: jest.fn().mockResolvedValue(0),
      } as unknown as jest.Mocked<FavoritosRepository>;

      prismaMock = {
        perfilFornecedor: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'forn-perfil-1',
            statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
          }),
        },
        evento: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'evt-1',
            organizadorId: 'org-1',
          }),
        },
        avaliacao: {
          findMany: jest.fn().mockResolvedValue([]),
        },
      };

      service = new FavoritosService(repo, prismaMock);
    });

    it('favoritar fornecedor aprovado com sucesso', async () => {
      const fav = await service.favoritar('org-1', 'forn-perfil-1');
      expect(fav).toBeDefined();
      expect(repo.criar).toHaveBeenCalled();
    });

    it('favoritar fornecedor que não está aprovado lança BadRequestException', async () => {
      prismaMock.perfilFornecedor.findFirst.mockResolvedValueOnce({
        id: 'forn-perfil-pendente',
        statusAprovacao: StatusAprovacaoFornecedor.PENDENTE,
      });

      await expect(service.favoritar('org-1', 'forn-perfil-pendente')).rejects.toThrow(BadRequestException);
    });

    it('favoritar é idempotente (não duplica nem lança erro se já existir)', async () => {
      repo.buscarExistente.mockResolvedValueOnce({ id: 'fav-ja-existe' } as any);

      const fav = await service.favoritar('org-1', 'forn-perfil-1');
      expect(fav.id).toBe('fav-ja-existe');
      expect(repo.criar).not.toHaveBeenCalled();
    });

    it('desfavoritar é idempotente', async () => {
      await expect(service.desfavoritar('org-1', 'forn-perfil-1')).resolves.not.toThrow();
      expect(repo.remover).toHaveBeenCalled();
    });
  });

  describe('PropostasService — Comparador de Propostas', () => {
    let service: PropostasService;
    let prismaMock: any;
    let agendaMock: any;

    beforeEach(() => {
      prismaMock = {
        evento: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'evt-1',
            organizadorId: 'org-1',
            data: new Date(Date.now() + 60 * 24 * 3600 * 1000), // daqui a 60 dias
          }),
        },
        proposta: {
          findMany: jest.fn(),
        },
        contratacao: {
          count: jest.fn().mockResolvedValue(0),
        },
        avaliacao: {
          findMany: jest.fn().mockResolvedValue([{ nota: 5 }]),
        },
      };

      agendaMock = {
        verificarDisponibilidade: jest.fn().mockResolvedValue({ disponivel: true }),
      };

      service = new PropostasService(
        {} as any,
        {} as any,
        {} as any,
        agendaMock,
        {} as any,
        {} as any,
        prismaMock,
      );
    });

    it('rejeita se informar menos de 2 propostas', async () => {
      await expect(service.compararPropostas('org-1', 'evt-1', ['p1'])).rejects.toThrow(BadRequestException);
    });

    it('rejeita se informar mais de 4 propostas', async () => {
      await expect(service.compararPropostas('org-1', 'evt-1', ['p1', 'p2', 'p3', 'p4', 'p5'])).rejects.toThrow(
        BadRequestException,
      );
    });

    it('lança 404 se alguma proposta não pertencer ao evento', async () => {
      prismaMock.proposta.findMany.mockResolvedValueOnce([
        { id: 'p1', solicitacao: { eventoId: 'evt-1', perfilFornecedor: { servicos: [], usuario: {} } }, status: StatusProposta.ENVIADA },
        { id: 'p2', solicitacao: { eventoId: 'outro-evento', perfilFornecedor: { servicos: [], usuario: {} } }, status: StatusProposta.ENVIADA },
      ]);

      await expect(service.compararPropostas('org-1', 'evt-1', ['p1', 'p2'])).rejects.toThrow(NotFoundException);
    });

    it('lança 400 se alguma proposta não estiver ENVIADA', async () => {
      prismaMock.proposta.findMany.mockResolvedValueOnce([
        { id: 'p1', solicitacao: { eventoId: 'evt-1', perfilFornecedor: { servicos: [], usuario: {} } }, status: StatusProposta.ENVIADA },
        { id: 'p2', solicitacao: { eventoId: 'evt-1', perfilFornecedor: { servicos: [], usuario: {} } }, status: StatusProposta.RECUSADA },
      ]);

      await expect(service.compararPropostas('org-1', 'evt-1', ['p1', 'p2'])).rejects.toThrow(BadRequestException);
    });

    it('retorna os dados comparativos estruturados com sucesso', async () => {
      prismaMock.proposta.findMany.mockResolvedValueOnce([
        {
          id: 'p1',
          solicitacaoId: 'sol-1',
          valor: 5000,
          percentualSinal: 40,
          valorSinal: 2000,
          saldoRestante: 3000,
          validaAte: new Date(),
          descricao: 'Item 1\nItem 2',
          status: StatusProposta.ENVIADA,
          solicitacao: {
            eventoId: 'evt-1',
            perfilFornecedor: {
              id: 'forn-1',
              usuarioId: 'u-1',
              nomeComercial: 'Fornecedor A',
              cidade: 'Salvador',
              uf: 'BA',
              usuario: { fotoUrl: null },
              servicos: [{ categoria: 'BUFFET' }],
            },
          },
        },
        {
          id: 'p2',
          solicitacaoId: 'sol-2',
          valor: 6000,
          percentualSinal: 50,
          valorSinal: 3000,
          saldoRestante: 3000,
          validaAte: new Date(),
          descricao: 'Item A\nItem B',
          status: StatusProposta.ENVIADA,
          solicitacao: {
            eventoId: 'evt-1',
            perfilFornecedor: {
              id: 'forn-2',
              usuarioId: 'u-2',
              nomeComercial: 'Fornecedor B',
              cidade: 'Salvador',
              uf: 'BA',
              usuario: { fotoUrl: null },
              servicos: [{ categoria: 'DECORACAO' }],
            },
          },
        },
      ]);

      const comp = await service.compararPropostas('org-1', 'evt-1', ['p1', 'p2']);
      expect(comp).toHaveLength(2);
      expect(comp[0].valorTotal).toBe('5000.00');
      expect(comp[0].valorSinal).toBe('2000.00');
      expect(comp[0].fornecedor.nomeComercial).toBe('Fornecedor A');
      expect(comp[0].fornecedor.disponibilidadeNaData).toBe('Livre');
      expect(comp[0].politicaCancelamento).toBeDefined();
    });
  });
});
