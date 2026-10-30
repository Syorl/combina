import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import {
  DecisaoOcorrencia,
  PapelAvaliacao,
  Prisma,
  SituacaoRespostaMudancaData,
  StatusContratacao,
  StatusMudancaData,
  StatusOcorrencia,
  TipoOcorrencia,
} from '../../src/generated/prisma/client';
import { ContratacoesCronService } from '../../src/modules/contratacoes/service/contratacoes-cron.service';
import { calcularDistanciaKm } from '../../src/modules/contratacoes/utils/distancia.util';
import { MudancaDataService } from '../../src/modules/eventos/service/mudanca-data.service';
import { OcorrenciasService } from '../../src/modules/ocorrencias/service/ocorrencias.service';

describe('Mudar Data, Ocorrências e Substitutos (Testes Unitários)', () => {
  describe('Cálculo de Distância (Haversine)', () => {
    it('calcula a distância corretamente entre dois pontos', () => {
      // São Paulo (-23.5505, -46.6333) até Campinas (-22.9056, -47.0608) ~ 85-95 km
      const d = calcularDistanciaKm(-23.5505, -46.6333, -22.9056, -47.0608);
      expect(d).toBeGreaterThan(80);
      expect(d).toBeLessThan(100);
    });

    it('retorna zero para coordenadas idênticas', () => {
      const d = calcularDistanciaKm(-23.5505, -46.6333, -23.5505, -46.6333);
      expect(d).toBe(0);
    });
  });

  describe('ContratacoesCronService.temOcorrenciaAberta', () => {
    let cronService: ContratacoesCronService;
    let prismaMock: any;

    beforeEach(() => {
      prismaMock = {
        ocorrencia: {
          findFirst: jest.fn(),
        },
      };
      cronService = new ContratacoesCronService(prismaMock, {} as any);
    });

    it('retorna true se houver ocorrência com status ABERTA ou EM_ANALISE', async () => {
      prismaMock.ocorrencia.findFirst.mockResolvedValueOnce({ id: 'oc-1', status: StatusOcorrencia.ABERTA });
      const bloqueado = await cronService.temOcorrenciaAberta('contratacao-1');
      expect(bloqueado).toBe(true);
      expect(prismaMock.ocorrencia.findFirst).toHaveBeenCalledWith({
        where: {
          contratacaoId: 'contratacao-1',
          status: { in: [StatusOcorrencia.ABERTA, StatusOcorrencia.EM_ANALISE] },
        },
      });
    });

    it('retorna false se não houver ocorrência pendente', async () => {
      prismaMock.ocorrencia.findFirst.mockResolvedValueOnce(null);
      const bloqueado = await cronService.temOcorrenciaAberta('contratacao-1');
      expect(bloqueado).toBe(false);
    });
  });

  describe('OcorrenciasService', () => {
    let service: OcorrenciasService;
    let prismaMock: any;
    let ocorrenciasRepoMock: any;
    let notificacoesMock: any;
    let auditoriaMock: any;

    const orgId = 'org-1';
    const fornUserId = 'forn-user-1';
    const contratacaoId = 'contratacao-1';

    beforeEach(() => {
      prismaMock = {
        contratacao: {
          findUnique: jest.fn(),
          update: jest.fn(),
        },
        pagamento: {
          findMany: jest.fn(),
          updateMany: jest.fn(),
        },
        $transaction: jest.fn(async (callback) => callback(prismaMock)),
        ocorrencia: {
          update: jest.fn(),
        },
        historicoOcorrencia: {
          create: jest.fn(),
        },
      };

      ocorrenciasRepoMock = {
        gerarProximoProtocolo: jest.fn().mockResolvedValue('OC-0001'),
        buscarPorId: jest.fn(),
        buscarAbertaPorContratacao: jest.fn().mockResolvedValue(null),
        criar: jest.fn().mockImplementation((dados) => Promise.resolve({ id: 'oc-1', ...dados })),
        adicionarHistorico: jest.fn(),
        atualizar: jest.fn(),
      };

      notificacoesMock = {
        notificar: jest.fn().mockResolvedValue(undefined),
      };

      auditoriaMock = {
        registrarEm: jest.fn().mockResolvedValue(undefined),
      };

      service = new OcorrenciasService(
        prismaMock,
        ocorrenciasRepoMock,
        notificacoesMock,
        auditoriaMock,
      );
    });

    it('rejeita abertura de ocorrência por terceiro com 404', async () => {
      prismaMock.contratacao.findUnique.mockResolvedValueOnce({
        id: contratacaoId,
        evento: { organizadorId: orgId, data: new Date() },
        perfilFornecedor: { usuarioId: fornUserId },
      });

      await expect(
        service.abrirOcorrencia('terceiro', contratacaoId, {
          tipo: TipoOcorrencia.QUALIDADE_DIVERGENTE,
          descricao: 'Qualidade do serviço ficou abaixo do prometido',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('rejeita abertura de ocorrência antes da data do evento', async () => {
      const eventoFuturo = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
      prismaMock.contratacao.findUnique.mockResolvedValueOnce({
        id: contratacaoId,
        evento: { organizadorId: orgId, data: eventoFuturo },
        perfilFornecedor: { usuarioId: fornUserId },
      });

      await expect(
        service.abrirOcorrencia(orgId, contratacaoId, {
          tipo: TipoOcorrencia.NAO_COMPARECEU,
          descricao: 'Fornecedor não compareceu no evento',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejeita abertura de ocorrência após 7 dias corridos do evento', async () => {
      const eventoPassado = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000);
      prismaMock.contratacao.findUnique.mockResolvedValueOnce({
        id: contratacaoId,
        evento: { organizadorId: orgId, data: eventoPassado },
        perfilFornecedor: { usuarioId: fornUserId },
      });

      await expect(
        service.abrirOcorrencia(orgId, contratacaoId, {
          tipo: TipoOcorrencia.SERVICO_INCOMPLETO,
          descricao: 'Faltaram itens importantes no evento',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('organizador abre ocorrência com sucesso dentro do prazo de 7 dias', async () => {
      const eventoRecente = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      prismaMock.contratacao.findUnique.mockResolvedValueOnce({
        id: contratacaoId,
        evento: { nome: 'Casamento', organizadorId: orgId, data: eventoRecente },
        perfilFornecedor: { usuarioId: fornUserId },
      });

      const res = await service.abrirOcorrencia(orgId, contratacaoId, {
        tipo: TipoOcorrencia.ATRASO,
        descricao: 'Fornecedor atrasou 2 horas para montagem do som',
      });

      expect(res).toBeDefined();
      expect(res.protocolo).toBe('OC-0001');
      expect(res.papelAutor).toBe(PapelAvaliacao.ORGANIZADOR);
      expect(notificacoesMock.notificar).toHaveBeenCalledWith(
        expect.objectContaining({
          usuarioId: fornUserId,
          tipo: 'OCORRENCIA_ABERTA',
        }),
      );
    });

    it('rejeita resposta de terceiro com 404', async () => {
      ocorrenciasRepoMock.buscarPorId.mockResolvedValueOnce({
        id: 'oc-1',
        autorId: orgId,
        papelAutor: PapelAvaliacao.ORGANIZADOR,
        status: StatusOcorrencia.ABERTA,
        contratacao: {
          evento: { organizadorId: orgId },
          perfilFornecedor: { usuarioId: fornUserId },
        },
      });

      await expect(
        service.responderOcorrencia('terceiro', 'oc-1', {
          resposta: 'Minha versão dos fatos.',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('rejeita resposta do próprio autor com BadRequest', async () => {
      ocorrenciasRepoMock.buscarPorId.mockResolvedValueOnce({
        id: 'oc-1',
        autorId: orgId,
        papelAutor: PapelAvaliacao.ORGANIZADOR,
        status: StatusOcorrencia.ABERTA,
        contratacao: {
          evento: { organizadorId: orgId },
          perfilFornecedor: { usuarioId: fornUserId },
        },
      });

      await expect(
        service.responderOcorrencia(orgId, 'oc-1', {
          resposta: 'Minha réplica.',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('fornecedor responde à ocorrência do organizador com sucesso', async () => {
      ocorrenciasRepoMock.buscarPorId.mockResolvedValueOnce({
        id: 'oc-1',
        protocolo: 'OC-0001',
        autorId: orgId,
        papelAutor: PapelAvaliacao.ORGANIZADOR,
        status: StatusOcorrencia.ABERTA,
        resposta: null,
        contratacao: {
          evento: { organizadorId: orgId },
          perfilFornecedor: { usuarioId: fornUserId },
        },
      });

      prismaMock.ocorrencia.update.mockResolvedValueOnce({
        id: 'oc-1',
        status: StatusOcorrencia.EM_ANALISE,
        resposta: 'Tivemos imprevisto no trânsito mas compensamos o horário.',
      });

      const res = await service.responderOcorrencia(fornUserId, 'oc-1', {
        resposta: 'Tivemos imprevisto no trânsito mas compensamos o horário.',
      });

      expect(res.status).toBe(StatusOcorrencia.EM_ANALISE);
      expect(notificacoesMock.notificar).toHaveBeenCalledWith(
        expect.objectContaining({
          usuarioId: orgId,
          tipo: 'OCORRENCIA_RESPONDIDA',
        }),
      );
    });

    it('decisão da moderação calcula reembolso parcial corretamente', async () => {
      ocorrenciasRepoMock.buscarPorId.mockResolvedValueOnce({
        id: 'oc-1',
        protocolo: 'OC-0001',
        contratacaoId,
        status: StatusOcorrencia.EM_ANALISE,
        contratacao: {
          evento: { organizadorId: orgId },
          perfilFornecedor: { usuarioId: fornUserId },
        },
      });

      prismaMock.pagamento.findMany.mockResolvedValueOnce([
        { valor: new Prisma.Decimal(1000) },
      ]);

      prismaMock.ocorrencia.update.mockImplementationOnce(({ data }: any) => Promise.resolve({ id: 'oc-1', ...data }));

      const res = await service.decidirOcorrencia('admin-1', 'oc-1', {
        decisao: DecisaoOcorrencia.ACORDO_PARCIAL,
        percentualReembolso: 40,
        justificativa: 'Houve falha parcial na entrega acordada entre as partes.',
      });

      expect(res).toBeDefined();
      expect(res.status).toBe(StatusOcorrencia.RESOLVIDA);
      expect(res.decisao).toBe(DecisaoOcorrencia.ACORDO_PARCIAL);
      expect(auditoriaMock.registrarEm).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          acao: 'ADMIN_OCORRENCIA_DECIDIDA',
          atorId: 'admin-1',
        }),
      );
    });

    it('permite que ADMIN acesse ocorrência de qualquer usuário no buscarPorId', async () => {
      ocorrenciasRepoMock.buscarPorId.mockResolvedValueOnce({
        id: 'oc-1',
        protocolo: 'OC-0001',
        contratacao: {
          evento: { organizadorId: 'org-outro' },
          perfilFornecedor: { usuarioId: 'forn-outro' },
          pagamentos: [
            { id: 'pag-1', valor: new Prisma.Decimal(2000), status: 'EM_CUSTODIA' },
          ],
        },
      });

      const res = await service.buscarPorId('admin-id', 'oc-1', true);
      expect(res.id).toBe('oc-1');
      expect(res.valorCongelado).toBe('2000.00');
    });

    it('rejeita terceiro no buscarPorId quando não for admin com 404', async () => {
      ocorrenciasRepoMock.buscarPorId.mockResolvedValueOnce({
        id: 'oc-1',
        contratacao: {
          evento: { organizadorId: 'org-outro' },
          perfilFornecedor: { usuarioId: 'forn-outro' },
        },
      });

      await expect(
        service.buscarPorId('terceiro', 'oc-1', false),
      ).rejects.toThrow(NotFoundException);
    });

    it('listarMinhas retorna ocorrências do usuário com valor congelado', async () => {
      ocorrenciasRepoMock.listarPorUsuario = jest.fn().mockResolvedValueOnce([
        {
          id: 'oc-1',
          contratacao: {
            pagamentos: [
              { valor: new Prisma.Decimal(1500), status: 'EM_CUSTODIA' },
              { valor: new Prisma.Decimal(500), status: 'REPASSADO' },
            ],
          },
        },
      ]);
      ocorrenciasRepoMock.contarPorUsuario = jest.fn().mockResolvedValueOnce(1);

      const res = await service.listarMinhas(orgId, StatusOcorrencia.ABERTA, 1, 10);
      expect(res.total).toBe(1);
      expect(res.dados[0].valorCongelado).toBe('1500.00');
    });
  });

  describe('MudancaDataService', () => {
    let service: MudancaDataService;
    let prismaMock: any;
    let mudancaDataRepoMock: any;
    let notificacoesMock: any;
    let auditoriaMock: any;

    const orgId = 'org-1';
    const eventoId = 'evt-1';

    beforeEach(() => {
      prismaMock = {
        evento: {
          findUnique: jest.fn(),
          update: jest.fn(),
        },
        contratacao: {
          findMany: jest.fn(),
          update: jest.fn(),
        },
        bloqueioAgenda: {
          deleteMany: jest.fn(),
          create: jest.fn(),
        },
        solicitacaoMudancaData: {
          update: jest.fn(),
        },
        perfilFornecedor: {
          findUnique: jest.fn(),
        },
        $transaction: jest.fn(async (cb) => cb(prismaMock)),
      };

      mudancaDataRepoMock = {
        cancelarSolicitacoesPendentes: jest.fn(),
        criarSolicitacaoComRespostas: jest.fn(),
        buscarRespostaPorId: jest.fn(),
        atualizarResposta: jest.fn(),
        buscarSolicitacaoPendentePorEvento: jest.fn(),
      };

      notificacoesMock = {
        notificar: jest.fn().mockResolvedValue(undefined),
      };

      auditoriaMock = {
        registrarEm: jest.fn().mockResolvedValue(undefined),
      };

      service = new MudancaDataService(
        prismaMock,
        mudancaDataRepoMock,
        notificacoesMock,
        auditoriaMock,
      );
    });

    it('rejeita mudança com data no passado', async () => {
      prismaMock.evento.findUnique.mockResolvedValueOnce({
        id: eventoId,
        organizadorId: orgId,
        status: 'ATIVO',
      });

      const dataPassada = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      await expect(
        service.solicitarAlteracaoData(orgId, eventoId, { novaData: dataPassada }),
      ).rejects.toThrow(BadRequestException);
    });

    it('atualiza data diretamente se não houver contratações ativas', async () => {
      prismaMock.evento.findUnique.mockResolvedValueOnce({
        id: eventoId,
        organizadorId: orgId,
        status: 'ATIVO',
      });
      prismaMock.contratacao.findMany.mockResolvedValueOnce([]);

      const novaData = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
      const res = await service.solicitarAlteracaoData(orgId, eventoId, { novaData });

      expect((res as any).solicitacao).toBeNull();
      expect(prismaMock.evento.update).toHaveBeenCalled();
      expect(auditoriaMock.registrarEm).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ acao: 'EVENTO_DATA_ALTERADA' }),
      );
    });

    it('rejeita confirmação se houver fornecedores pendentes de resposta', async () => {
      prismaMock.evento.findUnique.mockResolvedValueOnce({
        id: eventoId,
        organizadorId: orgId,
      });

      mudancaDataRepoMock.buscarSolicitacaoPendentePorEvento.mockResolvedValueOnce({
        id: 'sol-1',
        respostas: [
          { situacao: SituacaoRespostaMudancaData.PENDENTE },
        ],
      });

      await expect(
        service.confirmarAlteracaoData(orgId, eventoId, {}),
      ).rejects.toThrow(BadRequestException);
    });

    it('listarPedidosPorFornecedor retorna pedidos do fornecedor', async () => {
      prismaMock.perfilFornecedor.findUnique.mockResolvedValueOnce({ id: 'perfil-f1' });
      mudancaDataRepoMock.listarPedidosPorFornecedor = jest.fn().mockResolvedValueOnce([
        { id: 'resp-1', situacao: SituacaoRespostaMudancaData.PENDENTE },
      ]);

      const res = await service.listarPedidosPorFornecedor('forn-user-1');
      expect(res).toHaveLength(1);
      expect(res[0].id).toBe('resp-1');
    });

    it('buscarPedidoPorId retorna pedido do próprio fornecedor e bloqueia terceiros', async () => {
      mudancaDataRepoMock.buscarRespostaPorId.mockResolvedValueOnce({
        id: 'resp-1',
        perfilFornecedor: { usuarioId: 'forn-user-1' },
      });

      const res = await service.buscarPedidoPorId('forn-user-1', 'resp-1');
      expect(res.id).toBe('resp-1');

      mudancaDataRepoMock.buscarRespostaPorId.mockResolvedValueOnce({
        id: 'resp-1',
        perfilFornecedor: { usuarioId: 'outro-forn' },
      });

      await expect(
        service.buscarPedidoPorId('forn-user-1', 'resp-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });
});
