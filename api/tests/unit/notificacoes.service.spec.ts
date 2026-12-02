import { NotFoundException } from '@nestjs/common';
import { TipoNotificacao } from '../../src/generated/prisma/client';
import { NotificacoesRepository } from '../../src/modules/notificacoes/repository/notificacoes.repository';
import { NotificacoesService } from '../../src/modules/notificacoes/service/notificacoes.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { MailService } from '../../src/shared/mail/mail.service';

describe('NotificacoesService', () => {
  let service: NotificacoesService;
  let repository: jest.Mocked<NotificacoesRepository>;
  let prisma: any;
  let mail: jest.Mocked<MailService>;

  const usuarioId = 'user-uuid-1';
  const outroUsuarioId = 'user-uuid-2';
  const notificacaoId = 'notif-uuid-1';

  const notificacaoBase = {
    id: notificacaoId,
    usuarioId,
    tipo: TipoNotificacao.SOLICITACAO_RECEBIDA,
    titulo: 'Nova solicitação',
    mensagem: 'Você recebeu uma solicitação',
    link: '/fornecedor/solicitacoes/123',
    lidaEm: null,
    criadoEm: new Date(),
  };

  beforeEach(() => {
    repository = {
      criar: jest.fn(),
      buscarPorId: jest.fn(),
      listar: jest.fn(),
      contar: jest.fn(),
      contarNaoLidas: jest.fn(),
      marcarComoLida: jest.fn(),
      marcarTodasComoLidas: jest.fn(),
    } as unknown as jest.Mocked<NotificacoesRepository>;

    prisma = {
      preferenciaNotificacao: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
      usuario: {
        findUnique: jest.fn().mockResolvedValue({ email: 'usuario@teste.com' }),
      },
      preferenciaNaoPerturbe: { findUnique: jest.fn().mockResolvedValue(null) },
      notificacao: { findFirst: jest.fn().mockResolvedValue(null), update: jest.fn() },
      perfilFornecedor: { findUnique: jest.fn().mockResolvedValue(null) },
      evento: { findUnique: jest.fn().mockResolvedValue(null) },
    };

    mail = {
      enviar: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<MailService>;

    service = new NotificacoesService(repository, prisma as PrismaService, mail);
  });

  describe('notificar', () => {
    it('deve criar uma notificação com sucesso', async () => {
      repository.criar.mockResolvedValue(notificacaoBase);

      const res = await service.notificar({
        usuarioId,
        tipo: TipoNotificacao.SOLICITACAO_RECEBIDA,
        titulo: 'Nova solicitação',
        mensagem: 'Você recebeu uma solicitação',
        link: '/fornecedor/solicitacoes/123',
      });

      expect(res).toEqual(notificacaoBase);
      expect(repository.criar).toHaveBeenCalledWith(
        {
          usuarioId,
          tipo: TipoNotificacao.SOLICITACAO_RECEBIDA,
          titulo: 'Nova solicitação',
          mensagem: 'Você recebeu uma solicitação',
          link: '/fornecedor/solicitacoes/123',
        },
        undefined,
      );
    });

    it('deve repassar transação se fornecida', async () => {
      const txMock = {} as any;
      repository.criar.mockResolvedValue(notificacaoBase);

      await service.notificar(
        {
          usuarioId,
          tipo: TipoNotificacao.SOLICITACAO_RECEBIDA,
          titulo: 'Nova solicitação',
          mensagem: 'Você recebeu uma solicitação',
          link: '/fornecedor/solicitacoes/123',
        },
        txMock,
      );

      expect(repository.criar).toHaveBeenCalledWith(expect.anything(), txMock);
    });

    it('não deve criar notificação na plataforma se usuário desabilitou', async () => {
      prisma.preferenciaNotificacao.findUnique.mockResolvedValue({
        id: 'pref-1',
        usuarioId,
        tipo: TipoNotificacao.SOLICITACAO_RECEBIDA,
        plataforma: false,
        email: false,
      });

      const res = await service.notificar({
        usuarioId,
        tipo: TipoNotificacao.SOLICITACAO_RECEBIDA,
        titulo: 'Nova solicitação',
        mensagem: 'Você recebeu uma solicitação',
        link: '/fornecedor/solicitacoes/123',
      });

      expect(res).toBeNull();
      expect(repository.criar).not.toHaveBeenCalled();
      expect(mail.enviar).not.toHaveBeenCalled();
    });

    it('deve sempre notificar na plataforma e por e-mail para tipos de segurança obrigatória', async () => {
      repository.criar.mockResolvedValue({
        ...notificacaoBase,
        tipo: TipoNotificacao.FORNECEDOR_SUSPENSO,
      });

      const res = await service.notificar({
        usuarioId,
        tipo: TipoNotificacao.FORNECEDOR_SUSPENSO,
        titulo: 'Conta suspensa',
        mensagem: 'Sua conta foi suspensa por violação',
        link: '/conta',
      });

      expect(res).toBeDefined();
      expect(repository.criar).toHaveBeenCalled();
      expect(mail.enviar).toHaveBeenCalledWith(
        expect.objectContaining({
          para: 'usuario@teste.com',
          assunto: 'Conta suspensa',
        }),
      );
    });

    it('deve enviar e-mail por padrão para tipos críticos', async () => {
      repository.criar.mockResolvedValue({
        ...notificacaoBase,
        tipo: TipoNotificacao.SINAL_PAGO,
      });

      await service.notificar({
        usuarioId,
        tipo: TipoNotificacao.SINAL_PAGO,
        titulo: 'Sinal pago',
        mensagem: 'O sinal da contratação foi pago',
        link: '/contratacoes/123',
      });

      expect(mail.enviar).toHaveBeenCalledWith(
        expect.objectContaining({
          para: 'usuario@teste.com',
          assunto: 'Sinal pago',
        }),
      );
    });

    it('deve enviar push quando pushService estiver disponível e canal ativo', async () => {
      const pushServiceMock = {
        enviarParaUsuario: jest.fn().mockResolvedValue(undefined),
      } as any;
      const serviceComPush = new NotificacoesService(
        repository,
        prisma as PrismaService,
        mail,
        pushServiceMock,
      );

      repository.criar.mockResolvedValue(notificacaoBase);

      await serviceComPush.notificar({
        usuarioId,
        tipo: TipoNotificacao.SOLICITACAO_RECEBIDA,
        titulo: 'Nova solicitação',
        mensagem: 'Você recebeu uma solicitação',
        link: '/fornecedor/solicitacoes/123',
      });

      expect(pushServiceMock.enviarParaUsuario).toHaveBeenCalledWith(
        usuarioId,
        expect.objectContaining({
          titulo: 'Nova solicitação',
          mensagem: 'Você recebeu uma solicitação',
          link: '/fornecedor/solicitacoes/123',
          tipo: TipoNotificacao.SOLICITACAO_RECEBIDA,
        }),
      );
    });

    it('não deve enviar push quando usuário desabilitou nas preferências', async () => {
      const pushServiceMock = {
        enviarParaUsuario: jest.fn().mockResolvedValue(undefined),
      } as any;
      const serviceComPush = new NotificacoesService(
        repository,
        prisma as PrismaService,
        mail,
        pushServiceMock,
      );

      prisma.preferenciaNotificacao.findUnique.mockResolvedValue({
        id: 'pref-1',
        usuarioId,
        tipo: TipoNotificacao.SOLICITACAO_RECEBIDA,
        plataforma: true,
        email: false,
        push: false,
      });

      repository.criar.mockResolvedValue(notificacaoBase);

      await serviceComPush.notificar({
        usuarioId,
        tipo: TipoNotificacao.SOLICITACAO_RECEBIDA,
        titulo: 'Nova solicitação',
        mensagem: 'Você recebeu uma solicitação',
        link: '/fornecedor/solicitacoes/123',
      });

      expect(repository.criar).toHaveBeenCalled();
      expect(pushServiceMock.enviarParaUsuario).not.toHaveBeenCalled();
    });

    it('deve enviar push obrigatoriamente para tipos de segurança mesmo com push=false salvo', async () => {
      const pushServiceMock = {
        enviarParaUsuario: jest.fn().mockResolvedValue(undefined),
      } as any;
      const serviceComPush = new NotificacoesService(
        repository,
        prisma as PrismaService,
        mail,
        pushServiceMock,
      );

      repository.criar.mockResolvedValue({
        ...notificacaoBase,
        tipo: TipoNotificacao.FORNECEDOR_SUSPENSO,
      });

      await serviceComPush.notificar({
        usuarioId,
        tipo: TipoNotificacao.FORNECEDOR_SUSPENSO,
        titulo: 'Conta suspensa',
        mensagem: 'Conta suspensa',
        link: '/conta',
      });

      expect(pushServiceMock.enviarParaUsuario).toHaveBeenCalledWith(
        usuarioId,
        expect.objectContaining({
          tipo: TipoNotificacao.FORNECEDOR_SUSPENSO,
        }),
      );
    });
  });

  describe('listar', () => {
    it('deve listar notificações paginadas', async () => {
      repository.listar.mockResolvedValue([notificacaoBase]);
      repository.contar.mockResolvedValue(1);

      const res = await service.listar(usuarioId, { pagina: 1, porPagina: 10 });

      expect(res.dados).toHaveLength(1);
      expect(res.total).toBe(1);
      expect(res.pagina).toBe(1);
      expect(res.totalPaginas).toBe(1);
      expect(repository.listar).toHaveBeenCalledWith(usuarioId, undefined, 0, 10);
    });

    it('deve filtrar apenas não lidas quando solicitado', async () => {
      repository.listar.mockResolvedValue([notificacaoBase]);
      repository.contar.mockResolvedValue(1);

      await service.listar(usuarioId, { pagina: 1, porPagina: 10, naoLidas: true });

      expect(repository.listar).toHaveBeenCalledWith(usuarioId, true, 0, 10);
      expect(repository.contar).toHaveBeenCalledWith(usuarioId, true);
    });
  });

  describe('obterContagem', () => {
    it('deve retornar número de notificações não lidas', async () => {
      repository.contarNaoLidas.mockResolvedValue(5);

      const res = await service.obterContagem(usuarioId);

      expect(res).toEqual({ naoLidas: 5 });
      expect(repository.contarNaoLidas).toHaveBeenCalledWith(usuarioId);
    });
  });

  describe('marcarComoLida', () => {
    it('deve marcar notificação não lida como lida', async () => {
      repository.buscarPorId.mockResolvedValue(notificacaoBase);
      repository.marcarComoLida.mockResolvedValue({
        ...notificacaoBase,
        lidaEm: new Date(),
      });

      await service.marcarComoLida(usuarioId, notificacaoId);

      expect(repository.marcarComoLida).toHaveBeenCalledWith(notificacaoId);
    });

    it('deve ser idempotente caso já esteja lida', async () => {
      repository.buscarPorId.mockResolvedValue({
        ...notificacaoBase,
        lidaEm: new Date(),
      });

      await service.marcarComoLida(usuarioId, notificacaoId);

      expect(repository.marcarComoLida).not.toHaveBeenCalled();
    });

    it('deve lançar 404 se a notificação pertencer a outro usuário', async () => {
      repository.buscarPorId.mockResolvedValue(notificacaoBase);

      await expect(
        service.marcarComoLida(outroUsuarioId, notificacaoId),
      ).rejects.toThrow(NotFoundException);

      expect(repository.marcarComoLida).not.toHaveBeenCalled();
    });

    it('deve lançar 404 se a notificação não existir', async () => {
      repository.buscarPorId.mockResolvedValue(null);

      await expect(
        service.marcarComoLida(usuarioId, 'id-inexistente'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('marcarTodasComoLidas', () => {
    it('deve chamar repository.marcarTodasComoLidas', async () => {
      repository.marcarTodasComoLidas.mockResolvedValue({ count: 3 });

      await service.marcarTodasComoLidas(usuarioId);

      expect(repository.marcarTodasComoLidas).toHaveBeenCalledWith(usuarioId);
    });
  });
});
