import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import {
  AlvoDenuncia,
  MotivoDenuncia,
  StatusDenuncia,
} from '../../src/generated/prisma/client';
import { AcaoModeracao } from '../../src/modules/moderacao/dto/decidir-denuncia.dto';
import { ModeracaoService } from '../../src/modules/moderacao/service/moderacao.service';

describe('ModeracaoService (unitário)', () => {
  let service: ModeracaoService;
  let repoMock: any;
  let fornecedoresServiceMock: any;

  const adminId = 'admin-uuid-1';

  beforeEach(() => {
    repoMock = {
      buscarDenunciaPorId: jest.fn(),
      listarDenuncias: jest.fn(),
      contarDenuncias: jest.fn(),
      contarAbertasPorAlvo: jest.fn(),
      obterResumoAlvo: jest.fn(),
      buscarAvaliacao: jest.fn(),
      restaurarAvaliacao: jest.fn(),
      buscarMensagem: jest.fn(),
      restaurarMensagem: jest.fn(),
      executarDecisaoTransacional: jest.fn(),
      obterResumoGeral: jest.fn(),
    };

    fornecedoresServiceMock = {
      suspender: jest.fn(),
    };

    service = new ModeracaoService(
      repoMock,
      fornecedoresServiceMock,
      { registrar: jest.fn().mockResolvedValue(undefined) } as never,
      {} as never,
    );
  });

  describe('decidirDenuncia', () => {
    it('lança 404 se denúncia não existir', async () => {
      repoMock.buscarDenunciaPorId.mockResolvedValue(null);

      await expect(
        service.decidirDenuncia(adminId, 'inexistente', {
          acao: AcaoModeracao.ARQUIVAR,
          decisao: 'Sem fundamentos',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('lança 409 se denúncia já estiver decidida', async () => {
      repoMock.buscarDenunciaPorId.mockResolvedValue({
        id: 'denuncia-1',
        status: StatusDenuncia.PROCEDENTE,
      });

      await expect(
        service.decidirDenuncia(adminId, 'denuncia-1', {
          acao: AcaoModeracao.ARQUIVAR,
          decisao: 'Sem fundamentos',
        }),
      ).rejects.toThrow(ConflictException);
    });

    it('lança 400 se tentar OCULTAR um PERFIL_FORNECEDOR', async () => {
      repoMock.buscarDenunciaPorId.mockResolvedValue({
        id: 'denuncia-1',
        alvo: AlvoDenuncia.PERFIL_FORNECEDOR,
        alvoId: 'perfil-1',
        status: StatusDenuncia.ABERTA,
      });

      await expect(
        service.decidirDenuncia(adminId, 'denuncia-1', {
          acao: AcaoModeracao.OCULTAR,
          decisao: 'Ocultar fornecedor',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('decide como OCULTAR com sucesso para AVALIACAO', async () => {
      repoMock.buscarDenunciaPorId.mockResolvedValue({
        id: 'denuncia-1',
        alvo: AlvoDenuncia.AVALIACAO,
        alvoId: 'av-1',
        status: StatusDenuncia.ABERTA,
      });
      repoMock.executarDecisaoTransacional.mockResolvedValue({
        id: 'denuncia-1',
        status: StatusDenuncia.PROCEDENTE,
      });

      const res = await service.decidirDenuncia(adminId, 'denuncia-1', {
        acao: AcaoModeracao.OCULTAR,
        decisao: 'Comentário ofensivo confirmado',
      });

      expect(res.status).toBe(StatusDenuncia.PROCEDENTE);
      expect(repoMock.executarDecisaoTransacional).toHaveBeenCalledWith(
        expect.objectContaining({
          alvo: AlvoDenuncia.AVALIACAO,
          alvoId: 'av-1',
          novoStatus: StatusDenuncia.PROCEDENTE,
          ocultarAlvo: true,
        }),
      );
    });

    it('lança 400 se tentar SUSPENDER_FORNECEDOR em AVALIACAO ou MENSAGEM', async () => {
      repoMock.buscarDenunciaPorId.mockResolvedValue({
        id: 'denuncia-1',
        alvo: AlvoDenuncia.MENSAGEM,
        alvoId: 'msg-1',
        status: StatusDenuncia.ABERTA,
      });

      await expect(
        service.decidirDenuncia(adminId, 'denuncia-1', {
          acao: AcaoModeracao.SUSPENDER_FORNECEDOR,
          decisao: 'Suspender',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('decide como SUSPENDER_FORNECEDOR: aciona FornecedoresService e fecha denúncias como PROCEDENTE', async () => {
      repoMock.buscarDenunciaPorId.mockResolvedValue({
        id: 'denuncia-1',
        alvo: AlvoDenuncia.PERFIL_FORNECEDOR,
        alvoId: 'perfil-1',
        status: StatusDenuncia.ABERTA,
      });
      repoMock.executarDecisaoTransacional.mockResolvedValue({
        id: 'denuncia-1',
        status: StatusDenuncia.PROCEDENTE,
      });

      const res = await service.decidirDenuncia(adminId, 'denuncia-1', {
        acao: AcaoModeracao.SUSPENDER_FORNECEDOR,
        decisao: 'Fraude comprovada nos serviços',
      });

      expect(res.status).toBe(StatusDenuncia.PROCEDENTE);
      expect(fornecedoresServiceMock.suspender).toHaveBeenCalledWith(
        'perfil-1',
        'Fraude comprovada nos serviços',
        expect.any(String),
      );
      expect(repoMock.executarDecisaoTransacional).toHaveBeenCalledWith(
        expect.objectContaining({
          alvo: AlvoDenuncia.PERFIL_FORNECEDOR,
          alvoId: 'perfil-1',
          novoStatus: StatusDenuncia.PROCEDENTE,
          ocultarAlvo: false,
        }),
      );
    });

    it('decide como MANTER: fecha denúncias como ARQUIVADA sem ocultar', async () => {
      repoMock.buscarDenunciaPorId.mockResolvedValue({
        id: 'denuncia-1',
        alvo: AlvoDenuncia.AVALIACAO,
        alvoId: 'av-1',
        status: StatusDenuncia.ABERTA,
      });
      repoMock.executarDecisaoTransacional.mockResolvedValue({
        id: 'denuncia-1',
        status: StatusDenuncia.ARQUIVADA,
      });

      const res = await service.decidirDenuncia(adminId, 'denuncia-1', {
        acao: AcaoModeracao.MANTER,
        decisao: 'Avaliação legítima',
      });

      expect(res.status).toBe(StatusDenuncia.ARQUIVADA);
      expect(repoMock.executarDecisaoTransacional).toHaveBeenCalledWith(
        expect.objectContaining({
          alvo: AlvoDenuncia.AVALIACAO,
          alvoId: 'av-1',
          novoStatus: StatusDenuncia.ARQUIVADA,
          ocultarAlvo: false,
        }),
      );
    });

    it('decide como ADVERTIR: fecha como PROCEDENTE sem ocultar', async () => {
      repoMock.buscarDenunciaPorId.mockResolvedValue({
        id: 'denuncia-1',
        alvo: AlvoDenuncia.MENSAGEM,
        alvoId: 'msg-1',
        status: StatusDenuncia.ABERTA,
      });
      repoMock.executarDecisaoTransacional.mockResolvedValue({
        id: 'denuncia-1',
        status: StatusDenuncia.PROCEDENTE,
      });

      const res = await service.decidirDenuncia(adminId, 'denuncia-1', {
        acao: AcaoModeracao.ADVERTIR,
        decisao: 'Linguagem inapropriada - primeira advertência',
      });

      expect(res.status).toBe(StatusDenuncia.PROCEDENTE);
      expect(repoMock.executarDecisaoTransacional).toHaveBeenCalledWith(
        expect.objectContaining({
          alvo: AlvoDenuncia.MENSAGEM,
          alvoId: 'msg-1',
          novoStatus: StatusDenuncia.PROCEDENTE,
          ocultarAlvo: false,
        }),
      );
    });

    it('decide como ARQUIVAR: fecha denúncias abertas do alvo como ARQUIVADA', async () => {
      repoMock.buscarDenunciaPorId.mockResolvedValue({
        id: 'denuncia-1',
        alvo: AlvoDenuncia.MENSAGEM,
        alvoId: 'msg-1',
        status: StatusDenuncia.ABERTA,
      });
      repoMock.executarDecisaoTransacional.mockResolvedValue({
        id: 'denuncia-1',
        status: StatusDenuncia.ARQUIVADA,
      });

      const res = await service.decidirDenuncia(adminId, 'denuncia-1', {
        acao: AcaoModeracao.ARQUIVAR,
        decisao: 'Mensagem dentro das diretrizes',
      });

      expect(res.status).toBe(StatusDenuncia.ARQUIVADA);
      expect(repoMock.executarDecisaoTransacional).toHaveBeenCalledWith(
        expect.objectContaining({
          alvo: AlvoDenuncia.MENSAGEM,
          alvoId: 'msg-1',
          novoStatus: StatusDenuncia.ARQUIVADA,
          ocultarAlvo: false,
        }),
      );
    });
  });

  describe('Restauração', () => {
    it('restaurarAvaliacao: lança 404 se não existir e restaura com sucesso se existir', async () => {
      repoMock.buscarAvaliacao.mockResolvedValueOnce(null);
      await expect(service.restaurarAvaliacao('invalida')).rejects.toThrow(
        NotFoundException,
      );

      repoMock.buscarAvaliacao.mockResolvedValueOnce({ id: 'av-1' });
      const res = await service.restaurarAvaliacao('av-1');
      expect(res.id).toBe('av-1');
      expect(repoMock.restaurarAvaliacao).toHaveBeenCalledWith('av-1');
    });

    it('restaurarMensagem: lança 404 se não existir e restaura com sucesso se existir', async () => {
      repoMock.buscarMensagem.mockResolvedValueOnce(null);
      await expect(service.restaurarMensagem('invalida')).rejects.toThrow(
        NotFoundException,
      );

      repoMock.buscarMensagem.mockResolvedValueOnce({ id: 'msg-1' });
      const res = await service.restaurarMensagem('msg-1');
      expect(res.id).toBe('msg-1');
      expect(repoMock.restaurarMensagem).toHaveBeenCalledWith('msg-1');
    });
  });
});
