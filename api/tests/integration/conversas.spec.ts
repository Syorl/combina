import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import type { AddressInfo } from 'node:net';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { ChatIoAdapter } from '../../src/modules/chat/gateway/socket-io.adapter';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { limparTabelas } from './setup';

const ORIGEM = 'http://localhost:3000';

describe('Aba Conversas e API de Conversas (Integração)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let url: string;
  const sockets: Socket[] = [];

  let tokenOrgA: string;
  let tokenOrgB: string;
  let tokenFornA: string;
  let tokenFornB: string;
  let tokenMembro: string;
  let tokenTerceiro: string;

  let idOrgA: string;
  let idFornA: string;
  let idMembro: string;

  let perfilFornAId: string;
  let perfilFornBId: string;

  let eventoAId: string;
  let eventoBId: string;

  let solAId: string;
  let solBId: string;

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

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const http = () => request(app.getHttpServer());

  const cadastrar = async (nome: string, email: string, perfil: 'ORGANIZADOR' | 'FORNECEDOR') => {
    const r = await http()
      .post('/auth/cadastro')
      .send({ nome, email, senha: 'SenhaSegura123!', perfil,
        aceiteTermosVersao: '1.0',
      });
    return { token: r.body.accessToken as string, id: r.body.usuario.id as string };
  };

  const pedirTicket = async (token: string): Promise<string> => {
    const r = await http().post('/chat/ticket').set(auth(token)).expect(200);
    return r.body.ticket;
  };

  const conectar = (ticket: string): Promise<Socket> =>
    new Promise((resolve, reject) => {
      const s = io(url, {
        auth: { ticket },
        reconnection: false,
        transports: ['websocket'],
        extraHeaders: { Origin: ORIGEM },
      });
      sockets.push(s);
      s.once('connect', () => resolve(s));
      s.once('connect_error', (e) => reject(e));
    });

  const conectarComo = async (token: string) => conectar(await pedirTicket(token));

  beforeEach(async () => {
    await limparTabelas();

    const orgA = await cadastrar('Carlos Organizador A', 'carlos.a@teste.com', 'ORGANIZADOR');
    const orgB = await cadastrar('Beatriz Organizadora B', 'beatriz.b@teste.com', 'ORGANIZADOR');
    const fornA = await cadastrar('Fernanda Fornecedora A', 'fernanda.a@teste.com', 'FORNECEDOR');
    const fornB = await cadastrar('Bruno Fornecedor B', 'bruno.b@teste.com', 'FORNECEDOR');
    const membro = await cadastrar('Mariana Membro', 'mariana.membro@teste.com', 'ORGANIZADOR');
    const terceiro = await cadastrar('Tiago Terceiro', 'tiago.terceiro@teste.com', 'ORGANIZADOR');

    tokenOrgA = orgA.token;
    tokenOrgB = orgB.token;
    tokenFornA = fornA.token;
    tokenFornB = fornB.token;
    tokenMembro = membro.token;
    tokenTerceiro = terceiro.token;

    idOrgA = orgA.id;
    idFornA = fornA.id;
    idMembro = membro.id;

    // Perfil Fornecedor A
    const pA = await http()
      .put('/fornecedores/meu-perfil')
      .set(auth(tokenFornA))
      .send({ nomeComercial: 'Buffet Delícias Festas', descricao: 'Buffet nobre', municipioId: 3509502 });
    perfilFornAId = pA.body.id;
    await prisma.perfilFornecedor.update({ where: { id: perfilFornAId }, data: { statusAprovacao: 'APROVADO' } });

    // Perfil Fornecedor B
    const pB = await http()
      .put('/fornecedores/meu-perfil')
      .set(auth(tokenFornB))
      .send({ nomeComercial: 'Fotografia Studio Criativo', descricao: 'Fotos e vídeos', municipioId: 3509502 });
    perfilFornBId = pB.body.id;
    await prisma.perfilFornecedor.update({ where: { id: perfilFornBId }, data: { statusAprovacao: 'APROVADO' } });

    // Evento A
    const eA = await http()
      .post('/eventos')
      .set(auth(tokenOrgA))
      .send({ nome: 'Casamento Carlos', data: new Date(Date.now() + 60 * 86_400_000).toISOString(), municipioId: 3509502 });
    eventoAId = eA.body.id;

    // Evento B
    const eB = await http()
      .post('/eventos')
      .set(auth(tokenOrgB))
      .send({ nome: 'Bodas Beatriz', data: new Date(Date.now() + 90 * 86_400_000).toISOString(), municipioId: 3509502 });
    eventoBId = eB.body.id;

    // Solicitação A (orgA <-> fornA)
    const sA = await http()
      .post('/solicitacoes')
      .set(auth(tokenOrgA))
      .send({ eventoId: eventoAId, fornecedorId: perfilFornAId, mensagem: 'Gostaria de um orçamento para buffet.' });
    solAId = sA.body.id;

    // Solicitação B (orgB <-> fornB)
    const sB = await http()
      .post('/solicitacoes')
      .set(auth(tokenOrgB))
      .send({ eventoId: eventoBId, fornecedorId: perfilFornBId, mensagem: 'Gostaria de fotos do evento.' });
    solBId = sB.body.id;

    // Convidar e aceitar membro na equipe do evento A
    await http()
      .post(`/eventos/${eventoAId}/equipe/convites`)
      .set(auth(tokenOrgA))
      .send({ email: 'mariana.membro@teste.com' })
      .expect(202);

    const convitesRes = await http().get('/convites').set(auth(tokenMembro)).expect(200);
    const conviteId = convitesRes.body[0].id;
    await http().post(`/convites/${conviteId}/aceitar`).set(auth(tokenMembro)).expect(204);
  });

  describe('Listagem e Isolamento de Conversas', () => {
    it('lista só as conversas do usuário logado', async () => {
      // Organizador A só vê solA
      const resOrgA = await http().get('/conversas').set(auth(tokenOrgA)).expect(200);
      expect(resOrgA.body.dados).toHaveLength(1);
      expect(resOrgA.body.dados[0].solicitacaoId).toBe(solAId);
      expect(resOrgA.body.dados[0].outraParte.nome).toBe('Buffet Delícias Festas');
      expect(resOrgA.body.dados[0].evento.nome).toBe('Casamento Carlos');
      expect(resOrgA.body.dados[0].status).toBe('PENDENTE');

      // Fornecedor A só vê solA
      const resFornA = await http().get('/conversas').set(auth(tokenFornA)).expect(200);
      expect(resFornA.body.dados).toHaveLength(1);
      expect(resFornA.body.dados[0].solicitacaoId).toBe(solAId);
      expect(resFornA.body.dados[0].outraParte.nome).toBe('Carlos Organizador A');

      // Organizador B só vê solB
      const resOrgB = await http().get('/conversas').set(auth(tokenOrgB)).expect(200);
      expect(resOrgB.body.dados).toHaveLength(1);
      expect(resOrgB.body.dados[0].solicitacaoId).toBe(solBId);
      expect(resOrgB.body.dados[0].outraParte.nome).toBe('Fotografia Studio Criativo');

      // Fornecedor B só vê solB
      const resFornB = await http().get('/conversas').set(auth(tokenFornB)).expect(200);
      expect(resFornB.body.dados).toHaveLength(1);
      expect(resFornB.body.dados[0].solicitacaoId).toBe(solBId);
    });

    it('equipe sem acesso ao chat não vê as conversas na listagem', async () => {
      // Mariana é membro da equipe do eventoA, mas não tem acesso ao chat
      const resMembro = await http().get('/conversas').set(auth(tokenMembro)).expect(200);
      expect(resMembro.body.dados).toHaveLength(0);
    });

    it('busca filtra por nome do evento e nome da outra parte', async () => {
      const buscaEvento = await http().get('/conversas?busca=Carlos').set(auth(tokenOrgA)).expect(200);
      expect(buscaEvento.body.dados).toHaveLength(1);

      const buscaOutraParte = await http().get('/conversas?busca=Buffet').set(auth(tokenOrgA)).expect(200);
      expect(buscaOutraParte.body.dados).toHaveLength(1);

      const buscaSemResultado = await http().get('/conversas?busca=NadaConsta').set(auth(tokenOrgA)).expect(200);
      expect(buscaSemResultado.body.dados).toHaveLength(0);
    });
  });

  describe('Permissões e Acesso (Terceiros e Equipe sem acesso → 404)', () => {
    it('terceiro recebe 404 ao tentar marcar lida ou arquivar', async () => {
      await http().post(`/conversas/${solAId}/lida`).set(auth(tokenTerceiro)).expect(404);
      await http().post(`/conversas/${solAId}/arquivar`).set(auth(tokenTerceiro)).expect(404);
      await http().delete(`/conversas/${solAId}/arquivar`).set(auth(tokenTerceiro)).expect(404);
    });

    it('membro da equipe sem acesso ao chat recebe 404 ao tentar marcar lida ou arquivar', async () => {
      await http().post(`/conversas/${solAId}/lida`).set(auth(tokenMembro)).expect(404);
      await http().post(`/conversas/${solAId}/arquivar`).set(auth(tokenMembro)).expect(404);
      await http().delete(`/conversas/${solAId}/arquivar`).set(auth(tokenMembro)).expect(404);
    });
  });

  describe('Ordenação pela Data da Última Mensagem', () => {
    it('ordena conversas de acordo com o envio de novas mensagens', async () => {
      // OrgA cria uma segunda solicitação com Fornecedor B
      const sA2 = await http()
        .post('/solicitacoes')
        .set(auth(tokenOrgA))
        .send({ eventoId: eventoAId, fornecedorId: perfilFornBId, mensagem: 'Orçamento fotografia' });
      const solA2Id = sA2.body.id;

      // Como solA2 foi criada depois, ela vem antes
      let lista = await http().get('/conversas').set(auth(tokenOrgA)).expect(200);
      expect(lista.body.dados[0].solicitacaoId).toBe(solA2Id);
      expect(lista.body.dados[1].solicitacaoId).toBe(solAId);

      // Aguarda 50ms para garantir timestamp distinto
      await new Promise((r) => setTimeout(r, 50));

      // Agora OrgA envia mensagem no chat de solA
      await http()
        .post(`/solicitacoes/${solAId}/mensagens`)
        .set(auth(tokenOrgA))
        .send({ texto: 'Novidade no buffet!' })
        .expect(201);

      // Agora solA passa para a primeira posição
      lista = await http().get('/conversas').set(auth(tokenOrgA)).expect(200);
      expect(lista.body.dados[0].solicitacaoId).toBe(solAId);
      expect(lista.body.dados[0].ultimaMensagem?.previa).toBe('Novidade no buffet!');
      expect(lista.body.dados[1].solicitacaoId).toBe(solA2Id);

      await new Promise((r) => setTimeout(r, 50));

      // FornB envia mensagem na solA2
      await http()
        .post(`/solicitacoes/${solA2Id}/mensagens`)
        .set(auth(tokenFornB))
        .send({ texto: 'Respondendo sobre as fotos!' })
        .expect(201);

      // solA2 volta ao topo
      lista = await http().get('/conversas').set(auth(tokenOrgA)).expect(200);
      expect(lista.body.dados[0].solicitacaoId).toBe(solA2Id);
      expect(lista.body.dados[0].ultimaMensagem?.previa).toBe('Respondendo sobre as fotos!');
    });
  });

  describe('Contagem de Não Lidas e Marcar como Lida', () => {
    it('contagem de não lidas sobe com mensagem nova e zera ao marcar como lida', async () => {
      // Fornecedor A inicialmente não tem mensagens enviadas no chat pelo organizador
      let contagem = await http().get('/conversas/nao-lidas').set(auth(tokenFornA)).expect(200);
      expect(contagem.body.total).toBe(0);

      // Organizador envia primeira mensagem no chat
      await http()
        .post(`/solicitacoes/${solAId}/mensagens`)
        .set(auth(tokenOrgA))
        .send({ texto: 'Olá, qual o cardápio padrão?' })
        .expect(201);

      // Contagem sobe para 1
      contagem = await http().get('/conversas/nao-lidas').set(auth(tokenFornA)).expect(200);
      expect(contagem.body.total).toBe(1);

      let lista = await http().get('/conversas').set(auth(tokenFornA)).expect(200);
      expect(lista.body.dados[0].naoLidas).toBe(1);

      // Organizador envia segunda mensagem
      await http()
        .post(`/solicitacoes/${solAId}/mensagens`)
        .set(auth(tokenOrgA))
        .send({ texto: 'Vocês têm opção vegetariana?' })
        .expect(201);

      // Contagem sobe para 2
      contagem = await http().get('/conversas/nao-lidas').set(auth(tokenFornA)).expect(200);
      expect(contagem.body.total).toBe(2);

      lista = await http().get('/conversas').set(auth(tokenFornA)).expect(200);
      expect(lista.body.dados[0].naoLidas).toBe(2);

      // O próprio autor (Organizador) não vê mensagens que ele mesmo enviou como não lidas
      const contagemAutor = await http().get('/conversas/nao-lidas').set(auth(tokenOrgA)).expect(200);
      expect(contagemAutor.body.total).toBe(0);

      // Filtro nao-lidas traz a conversa
      let filtroNaoLidas = await http().get('/conversas?filtro=nao-lidas').set(auth(tokenFornA)).expect(200);
      expect(filtroNaoLidas.body.dados).toHaveLength(1);

      // Fornecedor marca a conversa como lida
      await http().post(`/conversas/${solAId}/lida`).set(auth(tokenFornA)).expect(200);

      // Contagem zera!
      contagem = await http().get('/conversas/nao-lidas').set(auth(tokenFornA)).expect(200);
      expect(contagem.body.total).toBe(0);

      lista = await http().get('/conversas').set(auth(tokenFornA)).expect(200);
      expect(lista.body.dados[0].naoLidas).toBe(0);

      // Filtro nao-lidas agora retorna vazio
      filtroNaoLidas = await http().get('/conversas?filtro=nao-lidas').set(auth(tokenFornA)).expect(200);
      expect(filtroNaoLidas.body.dados).toHaveLength(0);
    });
  });

  describe('Arquivar e Desarquivar Conversas', () => {
    it('permite arquivar e desarquivar conversa por usuário', async () => {
      // Fornecedor A arquiva solA
      const arquivarRes = await http().post(`/conversas/${solAId}/arquivar`).set(auth(tokenFornA)).expect(200);
      expect(arquivarRes.body).toEqual({ ok: true, arquivada: true });

      // Na lista 'todas', a conversa não aparece mais
      const listaNormal = await http().get('/conversas').set(auth(tokenFornA)).expect(200);
      expect(listaNormal.body.dados).toHaveLength(0);

      // Na lista 'arquivadas', a conversa aparece
      const listaArquivadas = await http().get('/conversas?filtro=arquivadas').set(auth(tokenFornA)).expect(200);
      expect(listaArquivadas.body.dados).toHaveLength(1);
      expect(listaArquivadas.body.dados[0].solicitacaoId).toBe(solAId);
      expect(listaArquivadas.body.dados[0].arquivada).toBe(true);

      // Para o Organizador A, a conversa continua NÃO arquivada (arquivamento é por usuário)
      const listaOrg = await http().get('/conversas').set(auth(tokenOrgA)).expect(200);
      expect(listaOrg.body.dados).toHaveLength(1);
      expect(listaOrg.body.dados[0].arquivada).toBe(false);

      // Fornecedor A desarquiva
      const desarquivarRes = await http().delete(`/conversas/${solAId}/arquivar`).set(auth(tokenFornA)).expect(200);
      expect(desarquivarRes.body).toEqual({ ok: true, arquivada: false });

      // Volta a aparecer na lista principal
      const listaAposDesarquivar = await http().get('/conversas').set(auth(tokenFornA)).expect(200);
      expect(listaAposDesarquivar.body.dados).toHaveLength(1);
      expect(listaAposDesarquivar.body.dados[0].arquivada).toBe(false);
    });
  });

  describe('Proteção da Prévia e Mensagens Ocultadas', () => {
    it('não vaza texto de mensagem moderada/ocultada na prévia', async () => {
      const msgRes = await http()
        .post(`/solicitacoes/${solAId}/mensagens`)
        .set(auth(tokenOrgA))
        .send({ texto: 'Texto ultra confidencial censurado' })
        .expect(201);

      // Simula moderação ocultando a mensagem
      await prisma.mensagem.update({
        where: { id: msgRes.body.id },
        data: { ocultadaEm: new Date() },
      });

      const lista = await http().get('/conversas').set(auth(tokenFornA)).expect(200);
      expect(lista.body.dados[0].ultimaMensagem?.previa).toBe('Mensagem oculta');
      expect(lista.body.dados[0].ultimaMensagem?.previa).not.toContain('confidencial');
    });
  });

  describe('Tempo Real com WebSocket', () => {
    it('ao enviar mensagem, socket emite conversa:atualizada para as partes', async () => {
      const socketForn = await conectarComo(tokenFornA);
      expect(socketForn.connected).toBe(true);

      const eventoPromessa = new Promise<{ solicitacaoId: string; previa: string; naoLidas: number }>((resolve) => {
        socketForn.once('conversa:atualizada', (dados) => {
          resolve(dados);
        });
      });

      await http()
        .post(`/solicitacoes/${solAId}/mensagens`)
        .set(auth(tokenOrgA))
        .send({ texto: 'Mensagem em tempo real teste!' })
        .expect(201);

      const recebido = await eventoPromessa;
      expect(recebido.solicitacaoId).toBe(solAId);
      expect(recebido.previa).toBe('Mensagem em tempo real teste!');
      expect(recebido.naoLidas).toBeGreaterThanOrEqual(1);
    });
  });
});
