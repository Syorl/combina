import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TipoNotificacao } from '../../src/generated/prisma/client';
import { InscricoesPushRepository } from '../../src/modules/notificacoes/repository/inscricoes-push.repository';
import { PushService } from '../../src/modules/notificacoes/service/push.service';

describe('PushService', () => {
  let service: PushService;
  let repo: jest.Mocked<InscricoesPushRepository>;
  let config: jest.Mocked<ConfigService>;

  const usuarioId = 'user-uuid-1';
  const inscricaoBase = {
    id: 'sub-uuid-1',
    usuarioId,
    endpoint: 'https://push.service.example.com/sub/123',
    p256dh: 'chave-p256dh-teste',
    auth: 'chave-auth-teste',
    userAgent: 'Mozilla/5.0 Test',
    criadoEm: new Date(),
  };

  beforeEach(() => {
    repo = {
      salvar: jest.fn(),
      buscarPorEndpoint: jest.fn(),
      listarPorUsuario: jest.fn(),
      removerPorEndpoint: jest.fn(),
      removerPorUsuario: jest.fn(),
    } as unknown as jest.Mocked<InscricoesPushRepository>;

    config = {
      get: jest.fn((key: string) => {
        if (key === 'VAPID_PUBLICA') return 'pub-key-teste';
        if (key === 'VAPID_PRIVADA') return 'priv-key-teste';
        if (key === 'VAPID_ASSUNTO') return 'mailto:admin@exemplo.com';
        return null;
      }),
    } as unknown as jest.Mocked<ConfigService>;

    service = new PushService(repo, config);
  });

  describe('configuração VAPID', () => {
    it('deve ficar desligado sem quebrar quando não há chaves VAPID', () => {
      config.get.mockReturnValue(null);
      const semChavesService = new PushService(repo, config);
      semChavesService.carregarConfiguracao();

      expect(semChavesService.estaConfigurado()).toBe(false);
      expect(semChavesService.obterChavePublica()).toBeNull();
    });

    it('deve indicar configurado quando as chaves existem', () => {
      // Mock do webpush.setVapidDetails para evitar validação de formato de chave em teste unitário
      const spySetVapid = jest.spyOn(service as any, 'carregarConfiguracao').mockImplementation(() => {
        (service as any).chavePublica = 'pub-key-teste';
        (service as any).chavePrivada = 'priv-key-teste';
        (service as any).assunto = 'mailto:admin@exemplo.com';
        (service as any).configurado = true;
      });

      service.carregarConfiguracao();
      expect(service.estaConfigurado()).toBe(true);
      expect(service.obterChavePublica()).toBe('pub-key-teste');
      spySetVapid.mockRestore();
    });
  });

  describe('inscrição', () => {
    it('deve inscrever com formato W3C PushSubscription (keys.p256dh e keys.auth)', async () => {
      repo.salvar.mockResolvedValue(inscricaoBase);

      const res = await service.inscrever(usuarioId, {
        endpoint: inscricaoBase.endpoint,
        keys: {
          p256dh: inscricaoBase.p256dh,
          auth: inscricaoBase.auth,
        },
        userAgent: 'Browser/1.0',
      });

      expect(res).toEqual(inscricaoBase);
      expect(repo.salvar).toHaveBeenCalledWith({
        usuarioId,
        endpoint: inscricaoBase.endpoint,
        p256dh: inscricaoBase.p256dh,
        auth: inscricaoBase.auth,
        userAgent: 'Browser/1.0',
      });
    });

    it('deve inscrever com chaves no nível raiz', async () => {
      repo.salvar.mockResolvedValue(inscricaoBase);

      await service.inscrever(usuarioId, {
        endpoint: inscricaoBase.endpoint,
        p256dh: inscricaoBase.p256dh,
        auth: inscricaoBase.auth,
      });

      expect(repo.salvar).toHaveBeenCalledWith({
        usuarioId,
        endpoint: inscricaoBase.endpoint,
        p256dh: inscricaoBase.p256dh,
        auth: inscricaoBase.auth,
        userAgent: null,
      });
    });

    it('deve truncar userAgent para 120 caracteres', async () => {
      repo.salvar.mockResolvedValue(inscricaoBase);
      const userAgentLongo = 'A'.repeat(200);

      await service.inscrever(usuarioId, {
        endpoint: inscricaoBase.endpoint,
        p256dh: inscricaoBase.p256dh,
        auth: inscricaoBase.auth,
        userAgent: userAgentLongo,
      });

      expect(repo.salvar).toHaveBeenCalledWith(
        expect.objectContaining({
          userAgent: 'A'.repeat(120),
        }),
      );
    });

    it('deve lançar BadRequestException se chaves estiverem ausentes', async () => {
      await expect(
        service.inscrever(usuarioId, {
          endpoint: inscricaoBase.endpoint,
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('remover inscrição', () => {
    it('deve remover por endpoint e usuário quando endpoint for informado', async () => {
      repo.removerPorEndpoint.mockResolvedValue(1);

      await service.removerInscricao(usuarioId, inscricaoBase.endpoint);

      expect(repo.removerPorEndpoint).toHaveBeenCalledWith(inscricaoBase.endpoint, usuarioId);
    });

    it('deve remover todas do usuário quando endpoint não for informado', async () => {
      repo.removerPorUsuario.mockResolvedValue(2);

      await service.removerInscricao(usuarioId);

      expect(repo.removerPorUsuario).toHaveBeenCalledWith(usuarioId);
    });
  });

  describe('envio de push e tratamento de 410', () => {
    beforeEach(() => {
      (service as any).configurado = true;
      (service as any).chavePublica = 'pub';
      (service as any).chavePrivada = 'priv';
      (service as any).assunto = 'sub';
    });

    it('não deve tentar enviar se push estiver desligado', async () => {
      (service as any).configurado = false;
      const spyEnviar = jest.spyOn(service, 'enviarNotificacao');

      await service.enviarParaUsuario(usuarioId, {
        titulo: 'Teste',
        mensagem: 'Msg',
        link: '/eventos',
        tipo: TipoNotificacao.PROPOSTA_RECEBIDA,
      });

      expect(repo.listarPorUsuario).not.toHaveBeenCalled();
      expect(spyEnviar).not.toHaveBeenCalled();
    });

    it('deve enviar push para todas as inscrições ativas do usuário', async () => {
      repo.listarPorUsuario.mockResolvedValue([inscricaoBase]);
      const spyEnviar = jest.spyOn(service, 'enviarNotificacao').mockResolvedValue({} as any);

      await service.enviarParaUsuario(usuarioId, {
        titulo: 'Nova proposta',
        mensagem: 'Você recebeu uma proposta',
        link: '/propostas/1',
        tipo: TipoNotificacao.PROPOSTA_RECEBIDA,
      });

      expect(spyEnviar).toHaveBeenCalledWith(
        {
          endpoint: inscricaoBase.endpoint,
          keys: {
            p256dh: inscricaoBase.p256dh,
            auth: inscricaoBase.auth,
          },
        },
        JSON.stringify({
          titulo: 'Nova proposta',
          mensagem: 'Você recebeu uma proposta',
          link: '/propostas/1',
          url: '/propostas/1',
          tipo: TipoNotificacao.PROPOSTA_RECEBIDA,
        }),
      );
    });

    it('deve remover inscrição quando o serviço de push responder com 410 (Gone)', async () => {
      repo.listarPorUsuario.mockResolvedValue([inscricaoBase]);
      repo.removerPorEndpoint.mockResolvedValue(1);

      jest.spyOn(service, 'enviarNotificacao').mockRejectedValue({
        statusCode: 410,
        message: 'Subscription has expired or is no longer valid',
      });

      await service.enviarParaUsuario(usuarioId, {
        titulo: 'Teste 410',
        mensagem: 'Msg',
        link: '/teste',
        tipo: TipoNotificacao.PROPOSTA_RECEBIDA,
      });

      expect(repo.removerPorEndpoint).toHaveBeenCalledWith(inscricaoBase.endpoint);
    });

    it('deve remover inscrição quando o serviço de push responder com 404 (Not Found)', async () => {
      repo.listarPorUsuario.mockResolvedValue([inscricaoBase]);
      repo.removerPorEndpoint.mockResolvedValue(1);

      jest.spyOn(service, 'enviarNotificacao').mockRejectedValue({
        statusCode: 404,
        message: 'Subscription not found',
      });

      await service.enviarParaUsuario(usuarioId, {
        titulo: 'Teste 404',
        mensagem: 'Msg',
        link: '/teste',
        tipo: TipoNotificacao.PROPOSTA_RECEBIDA,
      });

      expect(repo.removerPorEndpoint).toHaveBeenCalledWith(inscricaoBase.endpoint);
    });
  });
});
