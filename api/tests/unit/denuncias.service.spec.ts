import {
  ConflictException,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import {
  AlvoDenuncia,
  MotivoDenuncia,
  PapelAvaliacao,
  StatusAprovacaoFornecedor,
  StatusDenuncia,
} from '../../src/generated/prisma/client';
import { DenunciasService } from '../../src/modules/denuncias/service/denuncias.service';

describe('DenunciasService (unitário)', () => {
  let service: DenunciasService;
  let repoMock: any;

  const usuarioId = 'user-uuid-1';
  const outroUsuarioId = 'user-uuid-2';

  beforeEach(() => {
    repoMock = {
      criar: jest.fn(),
      buscarAbertaDoDenunciante: jest.fn(),
      contarDenunciasHoje: jest.fn().mockResolvedValue(0),
      listarPorDenunciante: jest.fn(),
      contarPorDenunciante: jest.fn(),
      buscarPerfilFornecedor: jest.fn(),
      buscarAvaliacao: jest.fn(),
      buscarMensagem: jest.fn(),
    };

    service = new DenunciasService(repoMock);
  });

  describe('Limite diário', () => {
    it('lança 429 se atingir 10 denúncias no dia', async () => {
      repoMock.contarDenunciasHoje.mockResolvedValue(10);

      await expect(
        service.criar(usuarioId, {
          alvo: AlvoDenuncia.PERFIL_FORNECEDOR,
          alvoId: 'perfil-uuid',
          motivo: MotivoDenuncia.SPAM,
        }),
      ).rejects.toThrow(
        new HttpException(
          'Limite de 10 denúncias por dia atingido',
          HttpStatus.TOO_MANY_REQUESTS,
        ),
      );
    });
  });

  describe('Denúncia de PERFIL_FORNECEDOR', () => {
    it('cria denúncia com sucesso para fornecedor aprovado de outro usuário', async () => {
      repoMock.buscarPerfilFornecedor.mockResolvedValue({
        id: 'perfil-1',
        usuarioId: outroUsuarioId,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      });
      repoMock.buscarAbertaDoDenunciante.mockResolvedValue(null);
      repoMock.criar.mockResolvedValue({
        id: 'denuncia-1',
        alvo: AlvoDenuncia.PERFIL_FORNECEDOR,
        alvoId: 'perfil-1',
        motivo: MotivoDenuncia.FRAUDE,
        status: StatusDenuncia.ABERTA,
      });

      const res = await service.criar(usuarioId, {
        alvo: AlvoDenuncia.PERFIL_FORNECEDOR,
        alvoId: 'perfil-1',
        motivo: MotivoDenuncia.FRAUDE,
        descricao: 'Empresa suspeita',
      });

      expect(res.id).toBe('denuncia-1');
      expect(repoMock.criar).toHaveBeenCalled();
    });

    it('lança 404 se fornecedor não existir', async () => {
      repoMock.buscarPerfilFornecedor.mockResolvedValue(null);

      await expect(
        service.criar(usuarioId, {
          alvo: AlvoDenuncia.PERFIL_FORNECEDOR,
          alvoId: 'inexistente',
          motivo: MotivoDenuncia.FRAUDE,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('lança 404 se fornecedor não estiver APROVADO (ex: PENDENTE)', async () => {
      repoMock.buscarPerfilFornecedor.mockResolvedValue({
        id: 'perfil-1',
        usuarioId: outroUsuarioId,
        statusAprovacao: StatusAprovacaoFornecedor.PENDENTE,
      });

      await expect(
        service.criar(usuarioId, {
          alvo: AlvoDenuncia.PERFIL_FORNECEDOR,
          alvoId: 'perfil-1',
          motivo: MotivoDenuncia.FRAUDE,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('lança 404 se denunciante tentar denunciar o próprio perfil', async () => {
      repoMock.buscarPerfilFornecedor.mockResolvedValue({
        id: 'perfil-1',
        usuarioId: usuarioId, // mesmo usuário
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      });

      await expect(
        service.criar(usuarioId, {
          alvo: AlvoDenuncia.PERFIL_FORNECEDOR,
          alvoId: 'perfil-1',
          motivo: MotivoDenuncia.FRAUDE,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('Denúncia de AVALIACAO', () => {
    it('cria denúncia com sucesso para avaliação visível de fornecedor aprovado', async () => {
      repoMock.buscarAvaliacao.mockResolvedValue({
        id: 'av-1',
        autor: PapelAvaliacao.ORGANIZADOR,
        ocultadaEm: null,
        contratacao: {
          evento: { organizadorId: outroUsuarioId },
          perfilFornecedor: {
            usuarioId: 'terceiro-id',
            statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
          },
        },
      });
      repoMock.buscarAbertaDoDenunciante.mockResolvedValue(null);
      repoMock.criar.mockResolvedValue({ id: 'denuncia-2' });

      const res = await service.criar(usuarioId, {
        alvo: AlvoDenuncia.AVALIACAO,
        alvoId: 'av-1',
        motivo: MotivoDenuncia.CONTEUDO_OFENSIVO,
      });

      expect(res.id).toBe('denuncia-2');
    });

    it('lança 404 se avaliação já estiver oculta', async () => {
      repoMock.buscarAvaliacao.mockResolvedValue({
        id: 'av-1',
        autor: PapelAvaliacao.ORGANIZADOR,
        ocultadaEm: new Date(),
        contratacao: {
          evento: { organizadorId: outroUsuarioId },
          perfilFornecedor: {
            usuarioId: 'terceiro-id',
            statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
          },
        },
      });

      await expect(
        service.criar(usuarioId, {
          alvo: AlvoDenuncia.AVALIACAO,
          alvoId: 'av-1',
          motivo: MotivoDenuncia.CONTEUDO_OFENSIVO,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('lança 404 se denunciante for o autor da avaliação', async () => {
      repoMock.buscarAvaliacao.mockResolvedValue({
        id: 'av-1',
        autor: PapelAvaliacao.ORGANIZADOR,
        ocultadaEm: null,
        contratacao: {
          evento: { organizadorId: usuarioId }, // denunciante é o autor
          perfilFornecedor: {
            usuarioId: 'terceiro-id',
            statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
          },
        },
      });

      await expect(
        service.criar(usuarioId, {
          alvo: AlvoDenuncia.AVALIACAO,
          alvoId: 'av-1',
          motivo: MotivoDenuncia.CONTEUDO_OFENSIVO,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('Denúncia de MENSAGEM', () => {
    it('cria denúncia com sucesso se usuário participa da conversa e não é o autor', async () => {
      repoMock.buscarMensagem.mockResolvedValue({
        id: 'msg-1',
        autorId: outroUsuarioId,
        ocultadaEm: null,
        solicitacao: {
          evento: { organizadorId: usuarioId }, // participante
          perfilFornecedor: { usuarioId: outroUsuarioId },
        },
      });
      repoMock.buscarAbertaDoDenunciante.mockResolvedValue(null);
      repoMock.criar.mockResolvedValue({ id: 'denuncia-3' });

      const res = await service.criar(usuarioId, {
        alvo: AlvoDenuncia.MENSAGEM,
        alvoId: 'msg-1',
        motivo: MotivoDenuncia.CONTEUDO_OFENSIVO,
      });

      expect(res.id).toBe('denuncia-3');
    });

    it('lança 404 se denunciante for o próprio autor da mensagem', async () => {
      repoMock.buscarMensagem.mockResolvedValue({
        id: 'msg-1',
        autorId: usuarioId, // autor
        ocultadaEm: null,
        solicitacao: {
          evento: { organizadorId: usuarioId },
          perfilFornecedor: { usuarioId: outroUsuarioId },
        },
      });

      await expect(
        service.criar(usuarioId, {
          alvo: AlvoDenuncia.MENSAGEM,
          alvoId: 'msg-1',
          motivo: MotivoDenuncia.CONTEUDO_OFENSIVO,
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('lança 404 se usuário não participar da conversa', async () => {
      repoMock.buscarMensagem.mockResolvedValue({
        id: 'msg-1',
        autorId: 'terceiro-1',
        ocultadaEm: null,
        solicitacao: {
          evento: { organizadorId: 'terceiro-1' },
          perfilFornecedor: { usuarioId: 'terceiro-2' },
        },
      });

      await expect(
        service.criar(usuarioId, {
          alvo: AlvoDenuncia.MENSAGEM,
          alvoId: 'msg-1',
          motivo: MotivoDenuncia.CONTEUDO_OFENSIVO,
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('Denúncia duplicada', () => {
    it('lança 409 se mesma pessoa já tiver denúncia ABERTA para o mesmo alvo', async () => {
      repoMock.buscarPerfilFornecedor.mockResolvedValue({
        id: 'perfil-1',
        usuarioId: outroUsuarioId,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      });
      repoMock.buscarAbertaDoDenunciante.mockResolvedValue({
        id: 'denuncia-existente',
        status: StatusDenuncia.ABERTA,
      });

      await expect(
        service.criar(usuarioId, {
          alvo: AlvoDenuncia.PERFIL_FORNECEDOR,
          alvoId: 'perfil-1',
          motivo: MotivoDenuncia.SPAM,
        }),
      ).rejects.toThrow(ConflictException);
    });
  });
});
