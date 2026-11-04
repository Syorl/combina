import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import type { AddressInfo } from 'node:net';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { ChatIoAdapter } from '../../src/modules/chat/gateway/socket-io.adapter';
import { PrismaService } from '../../src/shared/prisma/prisma.service';

const ORIGEM = 'http://localhost:3000';

describe('Chat (Integração HTTP + WebSocket)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let url: string;
  const sockets: Socket[] = [];

  let tokenOrg: string;
  let tokenOrgB: string;
  let tokenForn: string;
  let tokenFornB: string;
  let solicitacaoId: string;
  let eventoId: string;
  let usuarioOrgId: string;
  let usuarioFornId: string;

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
    app.useWebSocketAdapter(new ChatIoAdapter(app, ORIGEM));
    await app.listen(0);
    url = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app?.close();
  });

  afterEach(() => {
    sockets.splice(0).forEach((s) => s.disconnect());
  });

  const cadastrar = async (nome: string, email: string, perfil: 'ORGANIZADOR' | 'FORNECEDOR') => {
    const r = await request(app.getHttpServer()).post('/auth/cadastro').send({ nome, email, senha: 'SenhaSegura123!', perfil,
        aceiteTermosVersao: '1.0',
      });
    return { token: r.body.accessToken as string, id: r.body.usuario.id as string };
  };

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  const pedirTicket = async (token: string): Promise<string> => {
    const r = await request(app.getHttpServer()).post('/chat/ticket').set(auth(token)).expect(200);
    return r.body.ticket;
  };

  const conectar = (ticket: string, origin: string = ORIGEM): Promise<Socket> =>
    new Promise((resolve, reject) => {
      const s = io(url, { auth: { ticket }, reconnection: false, transports: ['websocket'], extraHeaders: { Origin: origin } });
      sockets.push(s);
      s.once('connect', () => resolve(s));
      s.once('connect_error', (e) => reject(e));
    });

  const conectarComo = async (token: string) => conectar(await pedirTicket(token));

  const emitir = <T>(s: Socket, evento: string, corpo: unknown): Promise<T> =>
    new Promise((resolve) => s.emit(evento, corpo, resolve));

  const aguardar = <T>(s: Socket, evento: string): Promise<T> => new Promise((resolve) => s.once(evento, resolve));

  beforeEach(async () => {
    const org = await cadastrar('Carlos Organizador', 'carlos@teste.com', 'ORGANIZADOR');
    const orgB = await cadastrar('Outro Organizador', 'outro@teste.com', 'ORGANIZADOR');
    const forn = await cadastrar('Fernanda Fornecedora', 'fernanda@teste.com', 'FORNECEDOR');
    const fornB = await cadastrar('Bruno Fornecedor', 'bruno@teste.com', 'FORNECEDOR');
    tokenOrg = org.token;
    tokenOrgB = orgB.token;
    tokenForn = forn.token;
    tokenFornB = fornB.token;
    usuarioOrgId = org.id;
    usuarioFornId = forn.id;

    const perfil = await request(app.getHttpServer())
      .put('/fornecedores/meu-perfil')
      .set(auth(tokenForn))
      .send({ nomeComercial: 'Buffet Festas', descricao: 'Buffet completo', municipioId: 3509502 });
    await prisma.perfilFornecedor.update({ where: { id: perfil.body.id }, data: { statusAprovacao: 'APROVADO' } });

    const evento = await request(app.getHttpServer())
      .post('/eventos')
      .set(auth(tokenOrg))
      .send({ nome: 'Casamento', data: new Date(Date.now() + 40 * 86_400_000).toISOString(), municipioId: 3509502 });
    eventoId = evento.body.id;

    const sol = await request(app.getHttpServer())
      .post('/solicitacoes')
      .set(auth(tokenOrg))
      .send({ eventoId, fornecedorId: perfil.body.id, mensagem: 'Preciso de orçamento' });
    solicitacaoId = sol.body.id;
  });

  describe('Ticket do socket', () => {
    it('conecta com ticket válido e recusa sem ticket ou com ticket inventado', async () => {
      const s = await conectarComo(tokenOrg);
      expect(s.connected).toBe(true);
      await expect(conectar('')).rejects.toThrow('Não autorizado');
      await expect(conectar('ticket-inventado-que-nao-existe-no-banco')).rejects.toThrow('Não autorizado');
    });

    it('ticket é de uso único: a segunda conexão com o mesmo ticket é recusada', async () => {
      const ticket = await pedirTicket(tokenOrg);
      await conectar(ticket);
      await expect(conectar(ticket)).rejects.toThrow('Não autorizado');
    });

    it('ticket expirado é recusado', async () => {
      const ticket = await pedirTicket(tokenOrg);
      await prisma.ticketSocket.updateMany({ data: { expiraEm: new Date(Date.now() - 1000) } });
      await expect(conectar(ticket)).rejects.toThrow('Não autorizado');
    });

    it('guarda só o hash do ticket e exige autenticação para emitir', async () => {
      const ticket = await pedirTicket(tokenOrg);
      const registros = await prisma.ticketSocket.findMany();
      expect(registros).toHaveLength(1);
      expect(registros[0].tokenHash).toHaveLength(64);
      expect(registros[0].tokenHash).not.toBe(ticket);
      await request(app.getHttpServer()).post('/chat/ticket').expect(401);
    });

    it('o ticket vale como o usuário que o pediu: o fornecedor B não entra na conversa alheia', async () => {
      const s = await conectarComo(tokenFornB);
      const ack = await emitir<{ ok: boolean }>(s, 'conversa:entrar', { solicitacaoId });
      expect(ack.ok).toBe(false);
    });

    it('recusa origem diferente de FRONT_URL', async () => {
      const ticket = await pedirTicket(tokenOrg);
      await expect(conectar(ticket, 'http://evil.example')).rejects.toThrow();
    });
  });

  describe('Acesso HTTP', () => {
    it('terceiros recebem 404 em listar, enviar e marcar lidas', async () => {
      for (const token of [tokenOrgB, tokenFornB]) {
        await request(app.getHttpServer()).get(`/solicitacoes/${solicitacaoId}/mensagens`).set(auth(token)).expect(404);
        await request(app.getHttpServer())
          .post(`/solicitacoes/${solicitacaoId}/mensagens`)
          .set(auth(token))
          .send({ texto: 'oi' })
          .expect(404);
        await request(app.getHttpServer()).post(`/solicitacoes/${solicitacaoId}/mensagens/lidas`).set(auth(token)).expect(404);
      }
      await request(app.getHttpServer()).get(`/solicitacoes/${solicitacaoId}/mensagens`).expect(401);
    });

    it('os dois lados trocam mensagens, com paginação por cursor (antigas primeiro na página)', async () => {
      for (let i = 1; i <= 5; i++) {
        await request(app.getHttpServer())
          .post(`/solicitacoes/${solicitacaoId}/mensagens`)
          .set(auth(i % 2 ? tokenOrg : tokenForn))
          .send({ texto: `mensagem ${i}` })
          .expect(201);
      }
      const p1 = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/mensagens?limite=2`)
        .set(auth(tokenOrg))
        .expect(200);
      expect(p1.body.dados.map((m: { texto: string }) => m.texto)).toEqual(['mensagem 4', 'mensagem 5']);
      expect(p1.body.dados[1].autor).toBe('ORGANIZADOR');
      expect(p1.body.dados[0].autor).toBe('FORNECEDOR');
      expect(p1.body.dados[0]).not.toHaveProperty('autorId');
      expect(p1.body.proximoCursor).toBe(p1.body.dados[0].id);
      expect(p1.body.podeEscrever).toBe(true);

      const p2 = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/mensagens?limite=2&antes=${p1.body.proximoCursor}`)
        .set(auth(tokenForn))
        .expect(200);
      expect(p2.body.dados.map((m: { texto: string }) => m.texto)).toEqual(['mensagem 2', 'mensagem 3']);

      const p3 = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/mensagens?limite=2&antes=${p2.body.proximoCursor}`)
        .set(auth(tokenOrg))
        .expect(200);
      expect(p3.body.dados.map((m: { texto: string }) => m.texto)).toEqual(['mensagem 1']);
      expect(p3.body.proximoCursor).toBeNull();
    });

    it('valida o texto (vazio, longo demais, campo extra) e cursor de outra conversa', async () => {
      const enviar = (corpo: object) =>
        request(app.getHttpServer()).post(`/solicitacoes/${solicitacaoId}/mensagens`).set(auth(tokenOrg)).send(corpo);
      await enviar({ texto: '   ' }).expect(400);
      await enviar({ texto: 'x'.repeat(2001) }).expect(400);
      await enviar({ texto: 'oi', autorId: usuarioFornId }).expect(400);
      await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/mensagens?antes=${solicitacaoId}`)
        .set(auth(tokenOrg))
        .expect(400);
    });

    it('guarda o texto como veio (sem interpretar HTML); o front o renderiza como texto puro', async () => {
      const r = await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set(auth(tokenOrg))
        .send({ texto: '<img src=x onerror=alert(1)>' })
        .expect(201);
      expect(r.body.texto).toBe('<img src=x onerror=alert(1)>');
    });

    it('marca como lidas só as mensagens do outro lado', async () => {
      await request(app.getHttpServer()).post(`/solicitacoes/${solicitacaoId}/mensagens`).set(auth(tokenOrg)).send({ texto: 'da org' });
      await request(app.getHttpServer()).post(`/solicitacoes/${solicitacaoId}/mensagens`).set(auth(tokenForn)).send({ texto: 'do forn' });
      await request(app.getHttpServer()).post(`/solicitacoes/${solicitacaoId}/mensagens/lidas`).set(auth(tokenForn)).expect(204);
      const r = await request(app.getHttpServer()).get(`/solicitacoes/${solicitacaoId}/mensagens`).set(auth(tokenOrg));
      const porTexto = Object.fromEntries(r.body.dados.map((m: { texto: string; lidaEm: string | null }) => [m.texto, m.lidaEm]));
      expect(porTexto['da org']).not.toBeNull();
      expect(porTexto['do forn']).toBeNull();
    });

    it('limita o envio a 20 mensagens por minuto por usuário', async () => {
      for (let i = 0; i < 20; i++) {
        await request(app.getHttpServer()).post(`/solicitacoes/${solicitacaoId}/mensagens`).set(auth(tokenOrg)).send({ texto: `m${i}` }).expect(201);
      }
      await request(app.getHttpServer()).post(`/solicitacoes/${solicitacaoId}/mensagens`).set(auth(tokenOrg)).send({ texto: 'demais' }).expect(429);
      // o outro lado tem a própria cota
      await request(app.getHttpServer()).post(`/solicitacoes/${solicitacaoId}/mensagens`).set(auth(tokenForn)).send({ texto: 'ok' }).expect(201);
    });

    it('evento cancelado: leitura continua, escrita é recusada (409)', async () => {
      await request(app.getHttpServer()).post(`/solicitacoes/${solicitacaoId}/mensagens`).set(auth(tokenOrg)).send({ texto: 'antes' }).expect(201);
      await prisma.evento.update({ where: { id: eventoId }, data: { status: 'CANCELADO' } });
      const r = await request(app.getHttpServer()).get(`/solicitacoes/${solicitacaoId}/mensagens`).set(auth(tokenForn)).expect(200);
      expect(r.body.dados).toHaveLength(1);
      expect(r.body.podeEscrever).toBe(false);
      await request(app.getHttpServer()).post(`/solicitacoes/${solicitacaoId}/mensagens`).set(auth(tokenForn)).send({ texto: 'depois' }).expect(409);
    });
  });

  describe('Tempo real', () => {
    it('mensagem enviada por um lado chega ao outro na hora, e o terceiro não entra na sala', async () => {
      const org = await conectarComo(tokenOrg);
      const forn = await conectarComo(tokenForn);
      const terceiro = await conectarComo(tokenOrgB);
      expect(await emitir(org, 'conversa:entrar', { solicitacaoId })).toMatchObject({ ok: true, podeEscrever: true });
      expect(await emitir(forn, 'conversa:entrar', { solicitacaoId })).toMatchObject({ ok: true });
      expect(await emitir<{ ok: boolean }>(terceiro, 'conversa:entrar', { solicitacaoId })).toEqual({
        ok: false,
        erro: 'Não foi possível concluir a operação.',
      });

      const recebidaPeloTerceiro = jest.fn();
      terceiro.on('mensagem:nova', recebidaPeloTerceiro);
      const chegando = aguardar<{ texto: string; autor: string }>(forn, 'mensagem:nova');
      const ack = await emitir<{ ok: boolean; mensagem: { id: string } }>(org, 'mensagem:enviar', { solicitacaoId, texto: 'Olá, tudo bem?' });
      expect(ack.ok).toBe(true);
      expect(await chegando).toMatchObject({ texto: 'Olá, tudo bem?', autor: 'ORGANIZADOR' });
      await new Promise((r) => setTimeout(r, 150));
      expect(recebidaPeloTerceiro).not.toHaveBeenCalled();
      expect(await prisma.mensagem.count()).toBe(1);
    });

    it('mensagem enviada por HTTP também chega aos conectados', async () => {
      const forn = await conectarComo(tokenForn);
      await emitir(forn, 'conversa:entrar', { solicitacaoId });
      const chegando = aguardar<{ texto: string }>(forn, 'mensagem:nova');
      await request(app.getHttpServer()).post(`/solicitacoes/${solicitacaoId}/mensagens`).set(auth(tokenOrg)).send({ texto: 'via HTTP' }).expect(201);
      expect((await chegando).texto).toBe('via HTTP');
    });

    it('eventos do socket recusam dados inválidos e evento cancelado', async () => {
      const org = await conectarComo(tokenOrg);
      await emitir(org, 'conversa:entrar', { solicitacaoId });
      expect(await emitir(org, 'mensagem:enviar', { solicitacaoId, texto: 123 })).toMatchObject({ ok: false });
      expect(await emitir(org, 'mensagem:enviar', { solicitacaoId: 'x', texto: 'oi' })).toMatchObject({ ok: false });
      expect(await emitir(org, 'mensagem:enviar', { solicitacaoId, texto: '' })).toMatchObject({ ok: false });
      await prisma.evento.update({ where: { id: eventoId }, data: { status: 'CANCELADO' } });
      expect(await emitir(org, 'mensagem:enviar', { solicitacaoId, texto: 'oi' })).toMatchObject({ ok: false });
    });

    it('avisa a leitura ao outro lado', async () => {
      const org = await conectarComo(tokenOrg);
      const forn = await conectarComo(tokenForn);
      await emitir(org, 'conversa:entrar', { solicitacaoId });
      await emitir(forn, 'conversa:entrar', { solicitacaoId });
      await emitir(org, 'mensagem:enviar', { solicitacaoId, texto: 'oi' });
      const lida = aguardar<{ por: string }>(org, 'mensagem:lidas');
      await emitir(forn, 'conversa:lidas', { solicitacaoId });
      expect((await lida).por).toBe('FORNECEDOR');
    });
  });

  describe('Notificações do chat', () => {
    const naoLidasDeChat = (usuarioId: string) =>
      prisma.notificacao.findMany({ where: { usuarioId, tipo: 'MENSAGEM_RECEBIDA', lidaEm: null } });

    it('notifica quando o destinatário não está conectado, no máximo uma não lida por conversa', async () => {
      const post = (texto: string) =>
        request(app.getHttpServer()).post(`/solicitacoes/${solicitacaoId}/mensagens`).set(auth(tokenOrg)).send({ texto }).expect(201);
      await post('primeira');
      await post('segunda');
      await post('terceira');
      const notificacoes = await naoLidasDeChat(usuarioFornId);
      expect(notificacoes).toHaveLength(1);
      expect(notificacoes[0].link).toBe(`/fornecedor/solicitacoes/${solicitacaoId}`);

      // lida a notificação, a próxima mensagem volta a notificar
      await prisma.notificacao.updateMany({ where: { usuarioId: usuarioFornId }, data: { lidaEm: new Date() } });
      await post('quarta');
      expect(await naoLidasDeChat(usuarioFornId)).toHaveLength(1);
    });

    it('não notifica quando o destinatário está conectado na conversa', async () => {
      const forn = await conectarComo(tokenForn);
      await emitir(forn, 'conversa:entrar', { solicitacaoId });
      await request(app.getHttpServer()).post(`/solicitacoes/${solicitacaoId}/mensagens`).set(auth(tokenOrg)).send({ texto: 'oi' }).expect(201);
      expect(await naoLidasDeChat(usuarioFornId)).toHaveLength(0);

      forn.disconnect();
      await new Promise((r) => setTimeout(r, 200));
      await request(app.getHttpServer()).post(`/solicitacoes/${solicitacaoId}/mensagens`).set(auth(tokenOrg)).send({ texto: 'e agora?' }).expect(201);
      expect(await naoLidasDeChat(usuarioFornId)).toHaveLength(1);
    });

    it('o fornecedor também notifica o organizador, com o link do organizador', async () => {
      await request(app.getHttpServer()).post(`/solicitacoes/${solicitacaoId}/mensagens`).set(auth(tokenForn)).send({ texto: 'proposta a caminho' }).expect(201);
      const n = await naoLidasDeChat(usuarioOrgId);
      expect(n).toHaveLength(1);
      expect(n[0].link).toBe(`/organizador/solicitacoes/${solicitacaoId}`);
    });
  });
});
