import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { TipoNotificacao } from '../../src/generated/prisma/client';
import { AppModule } from '../../src/app.module';
import { NaoPerturbeService } from '../../src/modules/notificacoes/service/nao-perturbe.service';
import { NotificacoesService } from '../../src/modules/notificacoes/service/notificacoes.service';
import { PushService } from '../../src/modules/notificacoes/service/push.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';

describe('Não perturbe e notificações agrupadas (f9-13)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let notificacoes: NotificacoesService;
  let naoPerturbe: NaoPerturbeService;
  let push: PushService;
  let enviarPush: jest.SpyInstance;

  let token: string;
  let usuarioId: string;
  let eventoId: string;

  beforeAll(async () => {
    jest.spyOn(ThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true);
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .overrideProvider(ThrottlerStorage)
      .useValue({ increment: async () => ({ totalHits: 0, timeToExpire: 0, isBlocked: false, timeToBlockExpire: 0 }) })
      .compile();
    app = modulo.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
    prisma = app.get(PrismaService);
    notificacoes = app.get(NotificacoesService);
    naoPerturbe = app.get(NaoPerturbeService);
    push = app.get(PushService);
  });

  afterAll(async () => {
    await app?.close();
  });

  const auth = () => ({ Authorization: `Bearer ${token}` });
  const http = () => request(app.getHttpServer());

  beforeEach(async () => {
    enviarPush = jest.spyOn(push, 'enviarParaUsuario').mockResolvedValue(undefined);
    const r = await http()
      .post('/auth/cadastro')
      .send({ nome: 'Ana Organizadora', email: 'ana@teste.com', senha: 'SenhaSegura123!', perfil: 'ORGANIZADOR', aceiteTermosVersao: '1.0' });
    token = r.body.accessToken;
    usuarioId = r.body.usuario.id;
    const ev = await http()
      .post('/eventos')
      .set(auth())
      .send({ nome: 'Aniversário da Ana', data: new Date(Date.now() + 30 * 86_400_000).toISOString(), municipioId: 3509502 });
    eventoId = ev.body.id;
  });

  afterEach(() => enviarPush.mockRestore());

  const proposta = (n: number, evento = eventoId) =>
    notificacoes.notificar({
      usuarioId,
      tipo: TipoNotificacao.PROPOSTA_RECEBIDA,
      titulo: 'Nova proposta recebida',
      mensagem: `Proposta ${n}`,
      link: `/organizador/solicitacoes/${n}`,
      eventoId: evento,
    });

  describe('Preferência', () => {
    it('vem desligada com padrão 22h–8h e valida o formato', async () => {
      const r = await http().get('/conta/nao-perturbe').set(auth()).expect(200);
      expect(r.body).toEqual({ ativo: false, inicio: '22:00', fim: '08:00' });
      await http().put('/conta/nao-perturbe').set(auth()).send({ ativo: true, inicio: '25:00', fim: '08:00' }).expect(400);
      await http().put('/conta/nao-perturbe').set(auth()).send({ ativo: true, inicio: '08:00', fim: '08:00' }).expect(400);
      await http().put('/conta/nao-perturbe').set(auth()).send({ ativo: true, inicio: '21:00', fim: '07:30', usuarioId: 'x' }).expect(400);
      await http().put('/conta/nao-perturbe').set(auth()).send({ ativo: true, inicio: '21:00', fim: '07:30' }).expect(200);
      expect((await http().get('/conta/nao-perturbe').set(auth())).body).toEqual({ ativo: true, inicio: '21:00', fim: '07:30' });
      await http().get('/conta/nao-perturbe').expect(401);
    });
  });

  describe('Agrupamento', () => {
    it('3 propostas do mesmo evento em 10 min viram uma só', async () => {
      await proposta(1);
      await proposta(2);
      await proposta(3);
      const lista = await prisma.notificacao.findMany({ where: { usuarioId, tipo: 'PROPOSTA_RECEBIDA' } });
      expect(lista).toHaveLength(1);
      expect(lista[0]).toMatchObject({ agrupadas: 3, titulo: '3 novas propostas para Aniversário da Ana', mensagem: 'Proposta 3' });
      // o push agrupado usa a mesma tag, substituindo o anterior no aparelho
      expect(enviarPush).toHaveBeenLastCalledWith(usuarioId, expect.objectContaining({ tipo: `PROPOSTA_RECEBIDA:${eventoId}` }));
    });

    it('não agrupa outro evento, notificação já lida nem fora da janela', async () => {
      const outro = await http()
        .post('/eventos')
        .set(auth())
        .send({ nome: 'Outro', data: new Date(Date.now() + 20 * 86_400_000).toISOString(), municipioId: 3509502 });
      await proposta(1);
      await proposta(2, outro.body.id);
      expect(await prisma.notificacao.count({ where: { usuarioId } })).toBe(2);

      await prisma.notificacao.updateMany({ where: { usuarioId }, data: { lidaEm: new Date() } });
      await proposta(3);
      expect(await prisma.notificacao.count({ where: { usuarioId } })).toBe(3);

      await prisma.notificacao.updateMany({ where: { usuarioId }, data: { lidaEm: null, criadoEm: new Date(Date.now() - 11 * 60_000) } });
      await proposta(4);
      expect(await prisma.notificacao.count({ where: { usuarioId } })).toBe(4);
    });
  });

  describe('Durante o não perturbe', () => {
    /** Período de 24h menos 1 minuto: "agora" sempre cai dentro. */
    const ligarAgora = async () => {
      await prisma.preferenciaNaoPerturbe.create({ data: { usuarioId, ativo: true, inicio: '00:00', fim: '23:59' } });
    };

    it('segura push, cria a notificação na plataforma e manda um resumo único ao fim', async () => {
      await ligarAgora();
      await proposta(1);
      await proposta(2);
      await notificacoes.notificar({ usuarioId, tipo: TipoNotificacao.MENSAGEM_RECEBIDA, titulo: 'Nova mensagem', mensagem: 'Oi', link: '/x', eventoId });
      expect(enviarPush).not.toHaveBeenCalled();
      expect(await prisma.notificacao.count({ where: { usuarioId, adiadoPush: true } })).toBe(2);

      // ainda no período: nada de resumo
      expect(await naoPerturbe.enviarResumos()).toBe(0);
      expect(enviarPush).not.toHaveBeenCalled();

      // período acabou
      await prisma.preferenciaNaoPerturbe.update({ where: { usuarioId }, data: { ativo: false } });
      expect(await naoPerturbe.enviarResumos()).toBe(1);
      expect(enviarPush).toHaveBeenCalledTimes(1);
      expect(enviarPush.mock.calls[0][1].mensagem).toBe('Enquanto você descansava: 2 propostas, 1 mensagem');
      expect(await prisma.notificacao.count({ where: { usuarioId, adiadoPush: true } })).toBe(0);
      // e não repete
      expect(await naoPerturbe.enviarResumos()).toBe(0);
    });

    it('exceção: pedido do Agora para o fornecedor que está aberto agora', async () => {
      const r = await http()
        .post('/auth/cadastro')
        .send({ nome: 'Forn', email: 'forn@teste.com', senha: 'SenhaSegura123!', perfil: 'FORNECEDOR', aceiteTermosVersao: '1.0' });
      const fornId = r.body.usuario.id;
      const perfil = await http()
        .put('/fornecedores/meu-perfil')
        .set({ Authorization: `Bearer ${r.body.accessToken}` })
        .send({ nomeComercial: 'Doces', descricao: 'Doces', municipioId: 3509502 });
      await prisma.preferenciaNaoPerturbe.create({ data: { usuarioId: fornId, ativo: true, inicio: '00:00', fim: '23:59' } });
      const pedido = () =>
        notificacoes.notificar({ usuarioId: fornId, tipo: TipoNotificacao.AGORA_PEDIDO_RECEBIDO, titulo: 'Novo pedido', mensagem: 'R$ 50', link: '/fornecedor/agora/pedidos' });

      await pedido(); // fechado: segura
      expect(enviarPush).not.toHaveBeenCalled();

      await prisma.disponibilidadeAgora.create({ data: { perfilFornecedorId: perfil.body.id, aberto: true, abertoAte: new Date(Date.now() + 3600_000) } });
      await pedido(); // aberto: sai na hora
      expect(enviarPush).toHaveBeenCalledTimes(1);
    });

    it('notificações de segurança não são seguradas', async () => {
      await ligarAgora();
      await notificacoes.notificar({ usuarioId, tipo: TipoNotificacao.FORNECEDOR_SUSPENSO, titulo: 'Aviso', mensagem: 'x', link: '/conta' });
      const n = await prisma.notificacao.findFirst({ where: { usuarioId, tipo: 'FORNECEDOR_SUSPENSO' } });
      expect(n?.adiadoPush).toBe(false);
    });
  });
});
