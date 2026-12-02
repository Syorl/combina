import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';

describe('Orçamento, Tarefas e Agenda (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let tokenOrgA: string;
  let tokenOrgB: string;
  let tokenForn: string;
  let tokenAdmin: string;

  let eventoAId: string;
  let eventoBId: string;
  let eventoCanceladoId: string;

  let perfilFornecedorId: string;
  let servicoBuffetId: string;

  const diaFuturoIso = (dias: number): string => {
    const data = new Date();
    data.setUTCHours(12, 0, 0, 0);
    data.setUTCDate(data.getUTCDate() + dias);
    return data.toISOString().slice(0, 10);
  };

  const diaEventoA = diaFuturoIso(60);
  const diaEventoB = diaFuturoIso(65);
  const diaEventoCancelado = diaFuturoIso(40);
  const diaGasto1 = diaFuturoIso(10);
  const diaGasto2 = diaFuturoIso(11);
  const dataValidaAte = `${diaFuturoIso(15)}T12:00:00.000Z`;
  const dataEventoAIso = `${diaEventoA}T18:00:00.000Z`;

  beforeAll(async () => {
    jest.spyOn(ThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .overrideProvider(ThrottlerStorage)
      .useValue({
        increment: async () => ({
          totalHits: 0,
          timeToExpire: 0,
          isBlocked: false,
          timeToBlockExpire: 0,
        }),
      })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  beforeEach(async () => {
    const sufixo = Math.random().toString(36).substring(2, 8);

    // 1. Cadastra Organizador A
    const resOrgA = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Organizador A',
      email: `orga_${sufixo}@teste.com`,
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });
    tokenOrgA = resOrgA.body.accessToken;

    // 2. Cadastra Organizador B
    const resOrgB = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Organizador B',
      email: `orgb_${sufixo}@teste.com`,
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });
    tokenOrgB = resOrgB.body.accessToken;

    // 3. Cadastra Fornecedor
    const resForn = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Fornecedor Silva',
      email: `forn_${sufixo}@teste.com`,
      senha: 'SenhaSegura123!',
      perfil: 'FORNECEDOR',
        aceiteTermosVersao: '1.0',
      });
    tokenForn = resForn.body.accessToken;

    // 4. Cria Admin
    const emailAdmin = `admin_${sufixo}@teste.com`;
    const senhaHashAdmin = await gerarHashSenha('SenhaAdminForte123!');
    await prisma.usuario.create({
      data: {
        nome: 'Admin Master',
        email: emailAdmin,
        senhaHash: senhaHashAdmin,
        perfil: 'ADMIN',
      },
    });
    const resLoginAdmin = await request(app.getHttpServer()).post('/auth/login').send({
      email: emailAdmin,
      senha: 'SenhaAdminForte123!',
    });
    tokenAdmin = resLoginAdmin.body.accessToken;

    // Perfil do fornecedor
    const resPerfil = await request(app.getHttpServer())
      .put('/fornecedores/meu-perfil')
      .set('Authorization', `Bearer ${tokenForn}`)
      .send({
        nomeComercial: 'Buffet Imperial',
        descricao: 'Buffet completo para casamentos',
        municipioId: 3509502,
      });
    perfilFornecedorId = resPerfil.body.id;

    // Admin aprova fornecedor
    await request(app.getHttpServer())
      .post(`/admin/fornecedores/${perfilFornecedorId}/aprovar`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .expect(200);

    // Serviço do fornecedor
    const resServico = await request(app.getHttpServer())
      .post('/servicos')
      .set('Authorization', `Bearer ${tokenForn}`)
      .send({
        categoria: 'BUFFET',
        titulo: 'Menu Premium Degustação',
        descricao: 'Buffet completo 5 pratos',
        precoBase: 3500,
      });
    servicoBuffetId = resServico.body.id;

    // Evento do Organizador A
    const resEventoA = await request(app.getHttpServer())
      .post('/eventos')
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .send({
        nome: 'Casamento A',
        descricao: 'Casamento luxo',
        data: dataEventoAIso,
        municipioId: 3509502,
      });
    eventoAId = resEventoA.body.id;

    // Evento do Organizador B
    const resEventoB = await request(app.getHttpServer())
      .post('/eventos')
      .set('Authorization', `Bearer ${tokenOrgB}`)
      .send({
        nome: 'Aniversário B',
        data: `${diaEventoB}T19:00:00.000Z`,
        municipioId: 3509502,
      });
    eventoBId = resEventoB.body.id;

    // Evento cancelado do Organizador A
    const resEventoCanc = await request(app.getHttpServer())
      .post('/eventos')
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .send({
        nome: 'Evento Cancelado',
        data: `${diaEventoCancelado}T18:00:00.000Z`,
        municipioId: 3509502,
      });
    eventoCanceladoId = resEventoCanc.body.id;
    await request(app.getHttpServer())
      .post(`/eventos/${eventoCanceladoId}/cancelar`)
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .expect(200);
  });

  describe('Segurança, Perfis e Acesso Cruzado', () => {
    it('Fornecedor recebe 403 em qualquer rota de orçamento, tarefas ou cronograma', async () => {
      await request(app.getHttpServer())
        .get(`/eventos/${eventoAId}/orcamento`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(403);

      await request(app.getHttpServer())
        .put(`/eventos/${eventoAId}/orcamento`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .send({ teto: 5000 })
        .expect(403);

      await request(app.getHttpServer())
        .get(`/eventos/${eventoAId}/gastos`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(403);

      await request(app.getHttpServer())
        .get(`/eventos/${eventoAId}/tarefas`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(403);

      await request(app.getHttpServer())
        .get(`/eventos/${eventoAId}/cronograma`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(403);
    });

    it('Organizador B recebe 404 em tudo do evento de A', async () => {
      // Orçamento e Gastos
      await request(app.getHttpServer())
        .get(`/eventos/${eventoAId}/orcamento`)
        .set('Authorization', `Bearer ${tokenOrgB}`)
        .expect(404);

      await request(app.getHttpServer())
        .put(`/eventos/${eventoAId}/orcamento`)
        .set('Authorization', `Bearer ${tokenOrgB}`)
        .send({ teto: 5000 })
        .expect(404);

      await request(app.getHttpServer())
        .get(`/eventos/${eventoAId}/gastos`)
        .set('Authorization', `Bearer ${tokenOrgB}`)
        .expect(404);

      await request(app.getHttpServer())
        .post(`/eventos/${eventoAId}/gastos`)
        .set('Authorization', `Bearer ${tokenOrgB}`)
        .send({
          descricao: 'Flores',
          categoria: 'DECORACAO',
          valor: 200,
          data: diaGasto1,
        })
        .expect(404);

      // Tarefas
      await request(app.getHttpServer())
        .get(`/eventos/${eventoAId}/tarefas`)
        .set('Authorization', `Bearer ${tokenOrgB}`)
        .expect(404);

      await request(app.getHttpServer())
        .post(`/eventos/${eventoAId}/tarefas`)
        .set('Authorization', `Bearer ${tokenOrgB}`)
        .send({ titulo: 'Tarefa Invasora' })
        .expect(404);

      // Cronograma
      await request(app.getHttpServer())
        .get(`/eventos/${eventoAId}/cronograma`)
        .set('Authorization', `Bearer ${tokenOrgB}`)
        .expect(404);

      await request(app.getHttpServer())
        .post(`/eventos/${eventoAId}/cronograma`)
        .set('Authorization', `Bearer ${tokenOrgB}`)
        .send({
          inicio: dataEventoAIso,
          atividade: 'Invasão',
        })
        .expect(404);
    });

    it('Item de outro evento na URL responde 404', async () => {
      // Cria gasto no evento B
      const resGastoB = await request(app.getHttpServer())
        .post(`/eventos/${eventoBId}/gastos`)
        .set('Authorization', `Bearer ${tokenOrgB}`)
        .send({
          descricao: 'Gasto B',
          categoria: 'OUTROS',
          valor: 150,
          data: diaGasto1,
        })
        .expect(201);
      const gastoBId = resGastoB.body.id;

      // Organizador A tenta acessar gastoB através de eventoA -> 404
      await request(app.getHttpServer())
        .patch(`/eventos/${eventoAId}/gastos/${gastoBId}`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ descricao: 'Tentativa de alteração' })
        .expect(404);

      await request(app.getHttpServer())
        .delete(`/eventos/${eventoAId}/gastos/${gastoBId}`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(404);

      // Cria tarefa no evento B
      const resTarefaB = await request(app.getHttpServer())
        .post(`/eventos/${eventoBId}/tarefas`)
        .set('Authorization', `Bearer ${tokenOrgB}`)
        .send({ titulo: 'Tarefa B' })
        .expect(201);
      const tarefaBId = resTarefaB.body.id;

      // Organizador A tenta acessar tarefaB através de eventoA -> 404
      await request(app.getHttpServer())
        .patch(`/eventos/${eventoAId}/tarefas/${tarefaBId}`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ titulo: 'Tentativa' })
        .expect(404);

      await request(app.getHttpServer())
        .delete(`/eventos/${eventoAId}/tarefas/${tarefaBId}`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(404);

      // Cria item do cronograma no evento B
      const resItemB = await request(app.getHttpServer())
        .post(`/eventos/${eventoBId}/cronograma`)
        .set('Authorization', `Bearer ${tokenOrgB}`)
        .send({
          inicio: `${diaEventoB}T19:00:00.000Z`,
          atividade: 'Show B',
        })
        .expect(201);
      const itemBId = resItemB.body.id;

      // Organizador A tenta acessar itemB através de eventoA -> 404
      await request(app.getHttpServer())
        .patch(`/eventos/${eventoAId}/cronograma/${itemBId}`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ atividade: 'Tentativa' })
        .expect(404);

      await request(app.getHttpServer())
        .delete(`/eventos/${eventoAId}/cronograma/${itemBId}`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(404);
    });

    it('Em evento CANCELADO: leitura permitida, escrita retorna 400', async () => {
      // Leituras permitidas (200)
      await request(app.getHttpServer())
        .get(`/eventos/${eventoCanceladoId}/orcamento`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      await request(app.getHttpServer())
        .get(`/eventos/${eventoCanceladoId}/gastos`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      await request(app.getHttpServer())
        .get(`/eventos/${eventoCanceladoId}/tarefas`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      await request(app.getHttpServer())
        .get(`/eventos/${eventoCanceladoId}/cronograma`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      // Escritas rejeitadas com 400
      await request(app.getHttpServer())
        .put(`/eventos/${eventoCanceladoId}/orcamento`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ teto: 1000 })
        .expect(400);

      await request(app.getHttpServer())
        .post(`/eventos/${eventoCanceladoId}/gastos`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          descricao: 'Gasto Proibido',
          categoria: 'OUTROS',
          valor: 50,
          data: diaGasto1,
        })
        .expect(400);

      await request(app.getHttpServer())
        .post(`/eventos/${eventoCanceladoId}/tarefas`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ titulo: 'Tarefa Proibida' })
        .expect(400);

      await request(app.getHttpServer())
        .post(`/eventos/${eventoCanceladoId}/cronograma`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          inicio: `${diaEventoCancelado}T18:00:00.000Z`,
          atividade: 'Atividade Proibida',
        })
        .expect(400);
    });
  });

  describe('Orçamento e Gastos Manuais', () => {
    it('Somas com precisão Decimal (ex.: 0,10 + 0,20) e estouro de orçamento', async () => {
      // 1. Define teto geral de R$ 1,00 e categoria OUTROS de R$ 0,25
      const resPutOrcamento = await request(app.getHttpServer())
        .put(`/eventos/${eventoAId}/orcamento`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          teto: 1,
          categorias: [{ categoria: 'OUTROS', teto: 0.25 }],
        })
        .expect(200);

      expect(Number(resPutOrcamento.body.teto)).toBe(1);

      // 2. Lança primeiro gasto manual de R$ 0,10
      await request(app.getHttpServer())
        .post(`/eventos/${eventoAId}/gastos`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          descricao: 'Item 1',
          categoria: 'OUTROS',
          valor: 0.1,
          data: diaGasto1,
        })
        .expect(201);

      // 3. Lança segundo gasto manual de R$ 0,20
      await request(app.getHttpServer())
        .post(`/eventos/${eventoAId}/gastos`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          descricao: 'Item 2',
          categoria: 'OUTROS',
          valor: 0.2,
          data: diaGasto2,
        })
        .expect(201);

      // 4. Consulta orçamento: gasto total deve ser exatamente 0,30 e saldo 0,70
      const resOrcamento = await request(app.getHttpServer())
        .get(`/eventos/${eventoAId}/orcamento`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      expect(Number(resOrcamento.body.teto)).toBe(1);
      expect(Number(resOrcamento.body.gastoTotal)).toBe(0.3);
      expect(Number(resOrcamento.body.saldo)).toBe(0.7);

      // Categoria OUTROS: teto 0.25, gasto 0.30, saldo -0.05 (estouro!)
      const outros = resOrcamento.body.categorias.find((c: any) => c.categoria === 'OUTROS');
      expect(outros).toBeDefined();
      expect(Number(outros.teto)).toBe(0.25);
      expect(Number(outros.gasto)).toBe(0.3);
      expect(Number(outros.saldo)).toBe(-0.05);
    });

    it('Contratações ATIVAS entram no cálculo e contratação cancelada não conta', async () => {
      // 1. Solicitação e proposta de buffet contratada (R$ 3.000)
      const resSol = await request(app.getHttpServer())
        .post('/solicitacoes')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          eventoId: eventoAId,
          fornecedorId: perfilFornecedorId,
          servicoId: servicoBuffetId,
          mensagem: 'Gostaria de contratar',
        })
        .expect(201);

      const resProp = await request(app.getHttpServer())
        .post(`/solicitacoes/${resSol.body.id}/propostas`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .send({
          valor: 3000,
          descricao: 'Buffet Completo Premium',
          validaAte: dataValidaAte,
        })
        .expect(201);

      const resAceite = await request(app.getHttpServer())
        .post(`/propostas/${resProp.body.id}/aceitar`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);
      const contratacaoId = resAceite.body.id;

      await request(app.getHttpServer())
        .post(`/contratacoes/${contratacaoId}/pagar-sinal`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ forma: 'PIX' })
        .expect(200);

      // Define orçamento de 5000 para o evento
      await request(app.getHttpServer())
        .put(`/eventos/${eventoAId}/orcamento`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          teto: 5000,
          categorias: [{ categoria: 'BUFFET', teto: 3500 }],
        })
        .expect(200);

      // 2. Consulta orçamento: contratacao ativa conta 3000 em BUFFET
      const resComContratacao = await request(app.getHttpServer())
        .get(`/eventos/${eventoAId}/orcamento`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      expect(Number(resComContratacao.body.gastoTotal)).toBe(3000);
      expect(Number(resComContratacao.body.saldo)).toBe(2000);

      const buffet = resComContratacao.body.categorias.find((c: any) => c.categoria === 'BUFFET');
      expect(buffet).toBeDefined();
      expect(Number(buffet.gasto)).toBe(3000);
      expect(Number(buffet.saldo)).toBe(500);

      // 3. Cancela a contratação
      await request(app.getHttpServer())
        .post(`/contratacoes/${contratacaoId}/cancelar`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ motivo: 'Mudança de planos' })
        .expect(200);

      // 4. Consulta orçamento novamente: gasto da contratação cancelada NÃO conta mais
      const resAposCancelar = await request(app.getHttpServer())
        .get(`/eventos/${eventoAId}/orcamento`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      expect(Number(resAposCancelar.body.gastoTotal)).toBe(0);
      expect(Number(resAposCancelar.body.saldo)).toBe(5000);

      const buffetApos = resAposCancelar.body.categorias.find((c: any) => c.categoria === 'BUFFET');
      expect(Number(buffetApos.gasto)).toBe(0);
      expect(Number(buffetApos.saldo)).toBe(3500);
    });

    it('CRUD completo de Gastos Manuais', async () => {
      // POST
      const resPost = await request(app.getHttpServer())
        .post(`/eventos/${eventoAId}/gastos`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          descricao: 'Convites impressos',
          categoria: 'OUTROS',
          valor: 350.5,
          data: diaGasto1,
        })
        .expect(201);
      const gastoId = resPost.body.id;
      expect(resPost.body.descricao).toBe('Convites impressos');
      expect(Number(resPost.body.valor)).toBe(350.5);

      // GET
      const resGet = await request(app.getHttpServer())
        .get(`/eventos/${eventoAId}/gastos`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);
      expect(resGet.body).toHaveLength(1);
      expect(resGet.body[0].id).toBe(gastoId);

      // PATCH
      const resPatch = await request(app.getHttpServer())
        .patch(`/eventos/${eventoAId}/gastos/${gastoId}`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          descricao: 'Convites luxo impressos',
          valor: 400,
        })
        .expect(200);
      expect(resPatch.body.descricao).toBe('Convites luxo impressos');
      expect(Number(resPatch.body.valor)).toBe(400);

      // DELETE
      await request(app.getHttpServer())
        .delete(`/eventos/${eventoAId}/gastos/${gastoId}`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      const resDepois = await request(app.getHttpServer())
        .get(`/eventos/${eventoAId}/gastos`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);
      expect(resDepois.body).toHaveLength(0);
    });
  });

  describe('Tarefas', () => {
    it('CRUD e filtro de status nas tarefas', async () => {
      // POST 1: Pendente
      const resT1 = await request(app.getHttpServer())
        .post(`/eventos/${eventoAId}/tarefas`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          titulo: 'Escolher flores',
          descricao: 'Visitar floricultura',
          prazo: `${diaFuturoIso(20)}T12:00:00.000Z`,
          responsavel: 'Ana',
          ordem: 2,
        })
        .expect(201);
      expect(resT1.body.status).toBe('PENDENTE');

      // POST 2: Em andamento
      const resT2 = await request(app.getHttpServer())
        .post(`/eventos/${eventoAId}/tarefas`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          titulo: 'Degustar cardápio',
          status: 'EM_ANDAMENTO',
          ordem: 1,
        })
        .expect(201);

      // GET sem filtro (ordem: T2 antes de T1)
      const resListarTodas = await request(app.getHttpServer())
        .get(`/eventos/${eventoAId}/tarefas`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);
      expect(resListarTodas.body).toHaveLength(2);
      expect(resListarTodas.body[0].id).toBe(resT2.body.id);
      expect(resListarTodas.body[1].id).toBe(resT1.body.id);

      // GET com filtro status=EM_ANDAMENTO
      const resListarFiltro = await request(app.getHttpServer())
        .get(`/eventos/${eventoAId}/tarefas?status=EM_ANDAMENTO`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);
      expect(resListarFiltro.body).toHaveLength(1);
      expect(resListarFiltro.body[0].id).toBe(resT2.body.id);

      // PATCH: atualiza status para CONCLUIDA
      const resPatch = await request(app.getHttpServer())
        .patch(`/eventos/${eventoAId}/tarefas/${resT1.body.id}`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ status: 'CONCLUIDA' })
        .expect(200);
      expect(resPatch.body.status).toBe('CONCLUIDA');

      // DELETE
      await request(app.getHttpServer())
        .delete(`/eventos/${eventoAId}/tarefas/${resT1.body.id}`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      const resAposDel = await request(app.getHttpServer())
        .get(`/eventos/${eventoAId}/tarefas`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);
      expect(resAposDel.body).toHaveLength(1);
      expect(resAposDel.body[0].id).toBe(resT2.body.id);
    });
  });

  describe('Cronograma', () => {
    it('CRUD de itens manuais e inclusão automática de contratações ativas', async () => {
      // 1. Contratação ativa no evento A
      const resSol = await request(app.getHttpServer())
        .post('/solicitacoes')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          eventoId: eventoAId,
          fornecedorId: perfilFornecedorId,
          servicoId: servicoBuffetId,
          mensagem: 'Contratar para cronograma',
        })
        .expect(201);

      const resProp = await request(app.getHttpServer())
        .post(`/solicitacoes/${resSol.body.id}/propostas`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .send({
          valor: 2500,
          descricao: 'Menu Degustação Completo',
          validaAte: dataValidaAte,
        })
        .expect(201);

      const resAceiteCron = await request(app.getHttpServer())
        .post(`/propostas/${resProp.body.id}/aceitar`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      await request(app.getHttpServer())
        .post(`/contratacoes/${resAceiteCron.body.id}/pagar-sinal`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ forma: 'PIX' })
        .expect(200);

      // 2. Cria item manual do cronograma antes da data do evento
      const resManual1 = await request(app.getHttpServer())
        .post(`/eventos/${eventoAId}/cronograma`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          inicio: `${diaEventoA}T16:00:00.000Z`,
          fim: `${diaEventoA}T17:00:00.000Z`,
          atividade: 'Chegada da noiva e maquiagem',
          local: 'Camarim',
        })
        .expect(201);
      expect(resManual1.body.origem).toBe('MANUAL');

      // 3. Cria item manual do cronograma após a data do evento
      const resManual2 = await request(app.getHttpServer())
        .post(`/eventos/${eventoAId}/cronograma`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          inicio: `${diaEventoA}T23:00:00.000Z`,
          atividade: 'Encerramento e saída',
        })
        .expect(201);

      // 4. GET cronograma: deve listar os 3 itens ordenados cronologicamente
      // - 16h: Chegada da noiva (MANUAL)
      // - 18h: Buffet Imperial - Menu Premium Degustação (CONTRATACAO na data do evento)
      // - 23h: Encerramento (MANUAL)
      const resCronograma = await request(app.getHttpServer())
        .get(`/eventos/${eventoAId}/cronograma`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      expect(resCronograma.body).toHaveLength(3);

      expect(resCronograma.body[0].origem).toBe('MANUAL');
      expect(resCronograma.body[0].atividade).toBe('Chegada da noiva e maquiagem');

      expect(resCronograma.body[1].origem).toBe('CONTRATACAO');
      expect(resCronograma.body[1].atividade).toContain('Buffet Imperial');
      expect(resCronograma.body[1].atividade).toContain('Menu Premium Degustação');
      expect(new Date(resCronograma.body[1].inicio).toISOString()).toBe(dataEventoAIso);

      expect(resCronograma.body[2].origem).toBe('MANUAL');
      expect(resCronograma.body[2].atividade).toBe('Encerramento e saída');

      // 5. Validação: fim < inicio deve falhar com 400
      await request(app.getHttpServer())
        .post(`/eventos/${eventoAId}/cronograma`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          inicio: `${diaEventoA}T19:00:00.000Z`,
          fim: `${diaEventoA}T18:00:00.000Z`,
          atividade: 'Horário Inválido',
        })
        .expect(400);

      // 6. PATCH e DELETE no item manual
      await request(app.getHttpServer())
        .patch(`/eventos/${eventoAId}/cronograma/${resManual1.body.id}`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ local: 'Suíte Nupcial' })
        .expect(200);

      await request(app.getHttpServer())
        .delete(`/eventos/${eventoAId}/cronograma/${resManual1.body.id}`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      const resDepoisDel = await request(app.getHttpServer())
        .get(`/eventos/${eventoAId}/cronograma`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);
      expect(resDepoisDel.body).toHaveLength(2);
    });
  });
});
