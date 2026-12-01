import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { EtapaDiaD, StatusContratacao, TipoNotificacao } from '../../src/generated/prisma/client';
import { DiaDService } from '../../src/modules/dia-d/service/dia-d.service';

describe('DiaDService (unitário)', () => {
  let service: DiaDService;
  let repoMock: any;
  let notificacoesMock: any;
  let chatGatewayMock: any;

  const eventoId = 'evento-1';
  const organizadorId = 'user-organizador';
  const fornecedorUserId = 'user-fornecedor';
  const membroId = 'user-membro';
  const estranhoId = 'user-estranho';
  const contratacaoId = 'contratacao-1';

  // Usamos data atual como data do evento para que o teste caia dentro da janela
  const dataHoje = new Date();

  beforeEach(() => {
    repoMock = {
      buscarEventoComDetalhesDiaD: jest.fn(),
      buscarContratacaoDiaD: jest.fn(),
      atualizarStatusContratacao: jest.fn(),
    };

    notificacoesMock = {
      notificar: jest.fn().mockResolvedValue(true),
    };

    chatGatewayMock = {
      emitirParaUsuario: jest.fn(),
      emitirParaSala: jest.fn(),
    };

    service = new DiaDService(repoMock, notificacoesMock, chatGatewayMock);
  });

  describe('obterPainelDiaD', () => {
    it('lança NotFoundException se evento não existir', async () => {
      repoMock.buscarEventoComDetalhesDiaD.mockResolvedValue(null);

      await expect(service.obterPainelDiaD(organizadorId, eventoId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('lança ForbiddenException se usuário não for organizador nem membro da equipe', async () => {
      repoMock.buscarEventoComDetalhesDiaD.mockResolvedValue({
        id: eventoId,
        organizadorId,
        data: dataHoje,
        membros: [{ usuarioId: membroId }],
        itensCronograma: [],
        contratacoes: [],
        tarefas: [],
      });

      await expect(service.obterPainelDiaD(estranhoId, eventoId)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('retorna painel com fornecedores e cronograma para o organizador', async () => {
      repoMock.buscarEventoComDetalhesDiaD.mockResolvedValue({
        id: eventoId,
        nome: 'Casamento Teste',
        data: dataHoje,
        horarioInicio: '19:00',
        horarioFim: '03:00',
        endereco: 'Rua das Flores, 123',
        cidade: 'São Paulo',
        uf: 'SP',
        convidadosEstimados: 150,
        organizadorId,
        membros: [],
        itensCronograma: [
          {
            id: 'item-1',
            atividade: 'Cerimônia',
            inicio: new Date(Date.now() + 3600000), // daqui a 1 hora
            fim: new Date(Date.now() + 7200000),
            local: 'Altar',
            observacao: null,
          },
        ],
        contratacoes: [
          {
            id: contratacaoId,
            etapaDiaD: EtapaDiaD.A_CAMINHO,
            perfilFornecedor: {
              id: 'forn-1',
              nomeComercial: 'Buffet Delícia',
              telefone: '11999998888',
              usuarioId: fornecedorUserId,
              usuario: { id: fornecedorUserId, nome: 'Chefe João' },
            },
            proposta: {
              solicitacao: {
                id: 'solic-1',
                servico: { categoria: 'ALIMENTACAO', titulo: 'Buffet Completo' },
              },
            },
            historicoDiaD: [
              {
                id: 'hist-1',
                etapa: EtapaDiaD.A_CAMINHO,
                criadoEm: new Date(),
                autor: { id: fornecedorUserId, nome: 'Chefe João' },
              },
            ],
          },
        ],
        tarefas: [
          {
            id: 'tar-1',
            titulo: 'Checar iluminação',
            descricao: null,
            status: 'PENDENTE',
            prazo: new Date(),
            responsavelUsuario: { id: membroId, nome: 'Maria Auxiliar' },
          },
        ],
      });

      const resultado = await service.obterPainelDiaD(organizadorId, eventoId);

      expect(resultado.evento.nome).toBe('Casamento Teste');
      expect(resultado.estaNoDiaD).toBe(true);
      expect(resultado.proximoMarco).toBeDefined();
      expect(resultado.proximoMarco?.atividade).toBe('Cerimônia');
      expect(resultado.fornecedores).toHaveLength(1);
      expect(resultado.fornecedores[0].nomeComercial).toBe('Buffet Delícia');
      expect(resultado.fornecedores[0].rotuloEtapa).toBe('A caminho');
      expect(resultado.tarefasDoDia).toHaveLength(1);
    });

    it('permite acesso a membro ativo da equipe', async () => {
      repoMock.buscarEventoComDetalhesDiaD.mockResolvedValue({
        id: eventoId,
        nome: 'Festa da Equipe',
        data: dataHoje,
        organizadorId,
        membros: [{ usuarioId: membroId }],
        itensCronograma: [],
        contratacoes: [],
        tarefas: [],
      });

      const resultado = await service.obterPainelDiaD(membroId, eventoId);
      expect(resultado.evento.id).toBe(eventoId);
    });
  });

  describe('obterStatusContratacao', () => {
    it('lança NotFoundException se contratação não for encontrada', async () => {
      repoMock.buscarContratacaoDiaD.mockResolvedValue(null);

      await expect(service.obterStatusContratacao(organizadorId, contratacaoId)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('lança ForbiddenException para usuário não autorizado', async () => {
      repoMock.buscarContratacaoDiaD.mockResolvedValue({
        id: contratacaoId,
        perfilFornecedor: { usuarioId: fornecedorUserId },
        evento: { organizadorId, membros: [] },
      });

      await expect(service.obterStatusContratacao(estranhoId, contratacaoId)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('retorna status com histórico para o fornecedor dono', async () => {
      repoMock.buscarContratacaoDiaD.mockResolvedValue({
        id: contratacaoId,
        etapaDiaD: EtapaDiaD.CHEGOU,
        perfilFornecedor: { usuarioId: fornecedorUserId },
        evento: {
          id: eventoId,
          nome: 'Casamento',
          data: dataHoje,
          horarioInicio: '20:00',
          organizadorId,
          membros: [],
        },
        historicoDiaD: [
          {
            id: 'h1',
            etapa: EtapaDiaD.CHEGOU,
            criadoEm: new Date(),
            autor: { nome: 'Chefe João' },
          },
        ],
      });

      const res = await service.obterStatusContratacao(fornecedorUserId, contratacaoId);
      expect(res.contratacaoId).toBe(contratacaoId);
      expect(res.etapaAtual).toBe(EtapaDiaD.CHEGOU);
      expect(res.rotuloEtapa).toBe('Chegou');
      expect(res.historico).toHaveLength(1);
    });
  });

  describe('atualizarStatusContratacao', () => {
    it('lança ForbiddenException se usuário não for fornecedor nem equipe', async () => {
      repoMock.buscarContratacaoDiaD.mockResolvedValue({
        id: contratacaoId,
        status: StatusContratacao.ATIVA,
        perfilFornecedor: { usuarioId: fornecedorUserId },
        evento: { organizadorId, membros: [], data: dataHoje },
      });

      await expect(
        service.atualizarStatusContratacao(estranhoId, contratacaoId, { etapa: EtapaDiaD.CHEGOU }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('lança BadRequestException se contratação não estiver ATIVA', async () => {
      repoMock.buscarContratacaoDiaD.mockResolvedValue({
        id: contratacaoId,
        status: StatusContratacao.ENCERRADA,
        perfilFornecedor: { usuarioId: fornecedorUserId },
        evento: { organizadorId, membros: [], data: dataHoje },
      });

      await expect(
        service.atualizarStatusContratacao(fornecedorUserId, contratacaoId, { etapa: EtapaDiaD.CHEGOU }),
      ).rejects.toThrow(BadRequestException);
    });

    it('lança BadRequestException se estiver fora da janela do Dia D', async () => {
      const dataDistante = new Date('2030-01-01T00:00:00.000Z');
      repoMock.buscarContratacaoDiaD.mockResolvedValue({
        id: contratacaoId,
        status: StatusContratacao.ATIVA,
        perfilFornecedor: { usuarioId: fornecedorUserId },
        evento: { organizadorId, membros: [], data: dataDistante },
      });

      await expect(
        service.atualizarStatusContratacao(fornecedorUserId, contratacaoId, { etapa: EtapaDiaD.CHEGOU }),
      ).rejects.toThrow(BadRequestException);
    });

    it('lança BadRequestException se tentar alterar após FINALIZADO', async () => {
      repoMock.buscarContratacaoDiaD.mockResolvedValue({
        id: contratacaoId,
        status: StatusContratacao.ATIVA,
        etapaDiaD: EtapaDiaD.FINALIZADO,
        perfilFornecedor: { usuarioId: fornecedorUserId },
        evento: { organizadorId, membros: [], data: dataHoje },
      });

      await expect(
        service.atualizarStatusContratacao(fornecedorUserId, contratacaoId, { etapa: EtapaDiaD.A_CAMINHO }),
      ).rejects.toThrow(BadRequestException);
    });

    it('atualiza status com sucesso, emite via socket e envia notificação ao organizador quando fornecedor check-in', async () => {
      const agora = new Date();
      repoMock.buscarContratacaoDiaD.mockResolvedValue({
        id: contratacaoId,
        status: StatusContratacao.ATIVA,
        etapaDiaD: EtapaDiaD.A_CAMINHO,
        perfilFornecedor: {
          id: 'forn-1',
          nomeComercial: 'Buffet Delícia',
          usuarioId: fornecedorUserId,
        },
        evento: {
          id: eventoId,
          organizadorId,
          membros: [],
          data: dataHoje,
        },
      });

      repoMock.atualizarStatusContratacao.mockResolvedValue({
        contratacao: { id: contratacaoId, etapaDiaD: EtapaDiaD.CHEGOU },
        statusRegistro: { id: 'status-reg-1', etapa: EtapaDiaD.CHEGOU, criadoEm: agora },
      });

      const resultado = await service.atualizarStatusContratacao(fornecedorUserId, contratacaoId, {
        etapa: EtapaDiaD.CHEGOU,
      });

      expect(resultado.etapaAtual).toBe(EtapaDiaD.CHEGOU);
      expect(resultado.rotuloEtapa).toBe('Chegou');
      expect(chatGatewayMock.emitirParaUsuario).toHaveBeenCalledWith(
        organizadorId,
        'diad:status',
        expect.objectContaining({ etapa: EtapaDiaD.CHEGOU }),
      );
      expect(notificacoesMock.notificar).toHaveBeenCalledWith(
        expect.objectContaining({
          usuarioId: organizadorId,
          tipo: TipoNotificacao.DIA_D_CHECKIN_FORNECEDOR,
        }),
      );
    });
  });
});
