import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';

describe('Solicitações, Propostas e Contratações (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let tokenOrgA: string;
  let tokenOrgB: string;
  let tokenFornF: string;
  let tokenFornC: string;
  let tokenAdmin: string;

  let fornecedorFPerfilId: string;
  let fornecedorCPerfilId: string;
  let servicoFId: string;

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
    // 1. Organizador A
    const resOrgA = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Organizador A',
      email: 'org.a@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });
    tokenOrgA = resOrgA.body.accessToken;

    // 2. Organizador B
    const resOrgB = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Organizador B',
      email: 'org.b@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });
    tokenOrgB = resOrgB.body.accessToken;

    // 3. Fornecedor F (será aprovado)
    const resFornF = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Fornecedor F',
      email: 'forn.f@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'FORNECEDOR',
        aceiteTermosVersao: '1.0',
      });
    tokenFornF = resFornF.body.accessToken;

    // 4. Fornecedor C (ficará PENDENTE)
    const resFornC = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Fornecedor C',
      email: 'forn.c@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'FORNECEDOR',
        aceiteTermosVersao: '1.0',
      });
    tokenFornC = resFornC.body.accessToken;

    // 5. Admin
    const senhaHashAdmin = await gerarHashSenha('SenhaAdminForte123!');
    await prisma.usuario.create({
      data: {
        nome: 'Admin Master',
        email: 'admin.geral@teste.com',
        senhaHash: senhaHashAdmin,
        perfil: 'ADMIN',
      },
    });
    const resLoginAdmin = await request(app.getHttpServer()).post('/auth/login').send({
      email: 'admin.geral@teste.com',
      senha: 'SenhaAdminForte123!',
    });
    tokenAdmin = resLoginAdmin.body.accessToken;

    // Perfis dos fornecedores
    const resPerfilF = await request(app.getHttpServer())
      .put('/fornecedores/meu-perfil')
      .set('Authorization', `Bearer ${tokenFornF}`)
      .send({
        nomeComercial: 'Buffet F',
        descricao: 'Buffet e bebidas',
        municipioId: 3509502,
      });
    fornecedorFPerfilId = resPerfilF.body.id;

    // Aprova fornecedor F
    await request(app.getHttpServer())
      .post(`/admin/fornecedores/${fornecedorFPerfilId}/aprovar`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .expect(200);

    // Cria serviço para F
    const resServicoF = await request(app.getHttpServer())
      .post('/servicos')
      .set('Authorization', `Bearer ${tokenFornF}`)
      .send({
        categoria: 'BUFFET',
        titulo: 'Buffet Tradicional',
        descricao: 'Menu completo',
        precoBase: 120,
      });
    servicoFId = resServicoF.body.id;

    // Fornecedor C cria perfil mas NÃO é aprovado (permanece PENDENTE)
    const resPerfilC = await request(app.getHttpServer())
      .put('/fornecedores/meu-perfil')
      .set('Authorization', `Bearer ${tokenFornC}`)
      .send({
        nomeComercial: 'Fotografia C',
        descricao: 'Fotos',
        municipioId: 3509502,
      });
    fornecedorCPerfilId = resPerfilC.body.id;
  });

  it('Fluxo completo: evento -> fornecedor aprovado -> solicitação -> proposta -> aceite -> contratação com pagamento', async () => {
    const dataEvento = new Date(Date.now() + 86400000 * 30).toISOString();
    const dataValidade = new Date(Date.now() + 86400000 * 15).toISOString();

    // 1. Organizador A cria evento
    const resEvento = await request(app.getHttpServer())
      .post('/eventos')
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .send({
        nome: 'Formatura Medicina',
        data: dataEvento,
        municipioId: 3509502,
      })
      .expect(201);
    const eventoId = resEvento.body.id;

    // 2. Organizador A envia solicitação para Fornecedor F
    const resSolicitacao = await request(app.getHttpServer())
      .post('/solicitacoes')
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .send({
        eventoId,
        fornecedorId: fornecedorFPerfilId,
        servicoId: servicoFId,
        mensagem: 'Orçamento para 150 pessoas',
      })
      .expect(201);
    const solicitacaoId = resSolicitacao.body.id;
    expect(resSolicitacao.body.status).toBe('PENDENTE');

    // 3. Fornecedor F consulta recebidas (nunca vê e-mail do organizador)
    const resRecebidas = await request(app.getHttpServer())
      .get('/solicitacoes/recebidas')
      .set('Authorization', `Bearer ${tokenFornF}`)
      .expect(200);
    expect(resRecebidas.body.dados).toHaveLength(1);
    expect(resRecebidas.body.dados[0].evento.organizador.nome).toBe('Organizador A');
    expect(resRecebidas.body.dados[0].evento.organizador).not.toHaveProperty('email');

    // 4. Fornecedor F envia proposta
    const resProposta = await request(app.getHttpServer())
      .post(`/solicitacoes/${solicitacaoId}/propostas`)
      .set('Authorization', `Bearer ${tokenFornF}`)
      .send({
        valor: 4500.5,
        descricao: 'Buffet completo com equipe inclusa',
        validaAte: dataValidade,
      })
      .expect(201);
    const propostaId = resProposta.body.id;
    expect(resProposta.body.status).toBe('ENVIADA');

    // 5. Organizador A lista propostas da solicitação
    const resPropostasLista = await request(app.getHttpServer())
      .get(`/solicitacoes/${solicitacaoId}/propostas`)
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .expect(200);
    expect(resPropostasLista.body).toHaveLength(1);

    // 6. Organizador A aceita proposta (sem corpo)
    const resAceite = await request(app.getHttpServer())
      .post(`/propostas/${propostaId}/aceitar`)
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .expect(200);

    const contratacaoId = resAceite.body.id;
    expect(resAceite.body.status).toBe('PRE_RESERVADA');
    expect(resAceite.body.preReservaExpiraEm).toBeDefined();
    expect(Number(resAceite.body.valor)).toBe(4500.5);

    // 6.1 Organizador paga o sinal -> ATIVA com recibo CMB
    const resSinal = await request(app.getHttpServer())
      .post(`/contratacoes/${contratacaoId}/pagar-sinal`)
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .send({ forma: 'PIX' })
      .expect(200);

    expect(resSinal.body.status).toBe('ATIVA');
    expect(resSinal.body.reciboSinal).toMatch(/^CMB-\d{6}$/);
    expect(resSinal.body.pagamentos).toHaveLength(1);
    expect(resSinal.body.pagamentos[0]).toMatchObject({
      tipo: 'SINAL',
      status: 'EM_CUSTODIA',
      modo: 'SIMULADO',
      forma: 'PIX',
    });
    // Projeção segura: sem ids de dono nem dados de moderação
    expect(resSinal.body.evento).not.toHaveProperty('organizadorId');
    expect(resSinal.body.evento.organizador).toEqual({ nome: expect.any(String) });
    expect(resSinal.body.perfilFornecedor).not.toHaveProperty('usuarioId');
    expect(resSinal.body.perfilFornecedor).not.toHaveProperty('statusAprovacao');
    expect(resSinal.body.perfilFornecedor).not.toHaveProperty('motivoStatus');

    // 7. Ambas as partes consultam a contratação por ID
    await request(app.getHttpServer())
      .get(`/contratacoes/${contratacaoId}`)
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .expect(200)
      .expect(({ body }) => {
        expect(body.evento).not.toHaveProperty('organizadorId');
        expect(body.perfilFornecedor).not.toHaveProperty('usuarioId');
      });

    await request(app.getHttpServer())
      .get(`/contratacoes/${contratacaoId}`)
      .set('Authorization', `Bearer ${tokenFornF}`)
      .expect(200);
  });

  it('Organizador B e Fornecedor C não veem nada do par A <-> Fornecedor F (404)', async () => {
    const dataEvento = new Date(Date.now() + 86400000 * 20).toISOString();
    const dataValidade = new Date(Date.now() + 86400000 * 10).toISOString();

    const resEvento = await request(app.getHttpServer())
      .post('/eventos')
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .send({
        nome: 'Evento Secreto A',
        data: dataEvento,
        municipioId: 3550308,
      })
      .expect(201);
    const eventoId = resEvento.body.id;

    const resSolicitacao = await request(app.getHttpServer())
      .post('/solicitacoes')
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .send({
        eventoId,
        fornecedorId: fornecedorFPerfilId,
        mensagem: 'Orçamento privado',
      })
      .expect(201);
    const solicitacaoId = resSolicitacao.body.id;

    const resProposta = await request(app.getHttpServer())
      .post(`/solicitacoes/${solicitacaoId}/propostas`)
      .set('Authorization', `Bearer ${tokenFornF}`)
      .send({
        valor: 2000,
        descricao: 'Proposta confidencial',
        validaAte: dataValidade,
      })
      .expect(201);
    const propostaId = resProposta.body.id;

    const resContratacao = await request(app.getHttpServer())
      .post(`/propostas/${propostaId}/aceitar`)
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .expect(200);
    const contratacaoId = resContratacao.body.id;

    // Organizador B tentando acessar solicitação, propostas e contratação de A
    await request(app.getHttpServer())
      .get(`/solicitacoes/${solicitacaoId}`)
      .set('Authorization', `Bearer ${tokenOrgB}`)
      .expect(404);

    await request(app.getHttpServer())
      .get(`/solicitacoes/${solicitacaoId}/propostas`)
      .set('Authorization', `Bearer ${tokenOrgB}`)
      .expect(404);

    await request(app.getHttpServer())
      .get(`/contratacoes/${contratacaoId}`)
      .set('Authorization', `Bearer ${tokenOrgB}`)
      .expect(404);

    // Fornecedor C tentando acessar solicitação, propostas e contratação de F
    await request(app.getHttpServer())
      .get(`/solicitacoes/${solicitacaoId}`)
      .set('Authorization', `Bearer ${tokenFornC}`)
      .expect(404);

    await request(app.getHttpServer())
      .get(`/solicitacoes/${solicitacaoId}/propostas`)
      .set('Authorization', `Bearer ${tokenFornC}`)
      .expect(404);

    await request(app.getHttpServer())
      .get(`/contratacoes/${contratacaoId}`)
      .set('Authorization', `Bearer ${tokenFornC}`)
      .expect(404);
  });

  it('Fornecedor não pode aceitar proposta (403 Forbidden)', async () => {
    const dataEvento = new Date(Date.now() + 86400000 * 20).toISOString();
    const dataValidade = new Date(Date.now() + 86400000 * 10).toISOString();

    const resEvento = await request(app.getHttpServer())
      .post('/eventos')
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .send({
        nome: 'Evento Teste',
        data: dataEvento,
        municipioId: 3550308,
      })
      .expect(201);

    const resSolicitacao = await request(app.getHttpServer())
      .post('/solicitacoes')
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .send({
        eventoId: resEvento.body.id,
        fornecedorId: fornecedorFPerfilId,
        mensagem: 'Orçamento',
      })
      .expect(201);

    const resProposta = await request(app.getHttpServer())
      .post(`/solicitacoes/${resSolicitacao.body.id}/propostas`)
      .set('Authorization', `Bearer ${tokenFornF}`)
      .send({
        valor: 1000,
        descricao: 'Proposta',
        validaAte: dataValidade,
      })
      .expect(201);

    // Fornecedor tentando chamar rota de aceite
    await request(app.getHttpServer())
      .post(`/propostas/${resProposta.body.id}/aceitar`)
      .set('Authorization', `Bearer ${tokenFornF}`)
      .expect(403);
  });

  it('Solicitação para fornecedor PENDENTE retorna 404', async () => {
    const dataEvento = new Date(Date.now() + 86400000 * 20).toISOString();

    const resEvento = await request(app.getHttpServer())
      .post('/eventos')
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .send({
        nome: 'Evento Teste',
        data: dataEvento,
        municipioId: 3550308,
      })
      .expect(201);

    // Fornecedor C está PENDENTE
    await request(app.getHttpServer())
      .post('/solicitacoes')
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .send({
        eventoId: resEvento.body.id,
        fornecedorId: fornecedorCPerfilId,
        mensagem: 'Tentando enviar para fornecedor não aprovado',
      })
      .expect(404);
  });

  it('Aceite duplo simultâneo (Promise.all) gera apenas uma contratação e o outro recebe 409', async () => {
    const dataEvento = new Date(Date.now() + 86400000 * 25).toISOString();
    const dataValidade = new Date(Date.now() + 86400000 * 10).toISOString();

    const resEvento = await request(app.getHttpServer())
      .post('/eventos')
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .send({
        nome: 'Evento Concorrência',
        data: dataEvento,
        municipioId: 3550308,
      })
      .expect(201);

    const resSolicitacao = await request(app.getHttpServer())
      .post('/solicitacoes')
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .send({
        eventoId: resEvento.body.id,
        fornecedorId: fornecedorFPerfilId,
        mensagem: 'Orçamento',
      })
      .expect(201);

    const resProposta = await request(app.getHttpServer())
      .post(`/solicitacoes/${resSolicitacao.body.id}/propostas`)
      .set('Authorization', `Bearer ${tokenFornF}`)
      .send({
        valor: 1500,
        descricao: 'Proposta para teste concorrente',
        validaAte: dataValidade,
      })
      .expect(201);

    const propostaId = resProposta.body.id;

    // Dispara 2 aceites simultâneos
    const [res1, res2] = await Promise.all([
      request(app.getHttpServer())
        .post(`/propostas/${propostaId}/aceitar`)
        .set('Authorization', `Bearer ${tokenOrgA}`),
      request(app.getHttpServer())
        .post(`/propostas/${propostaId}/aceitar`)
        .set('Authorization', `Bearer ${tokenOrgA}`),
    ]);

    const statuses = [res1.status, res2.status].sort();
    expect(statuses).toEqual([200, 409]);

    // Confere no banco que apenas 1 contratação foi criada
    const totalContratacoes = await prisma.contratacao.count({
      where: { propostaId },
    });
    expect(totalContratacoes).toBe(1);
  });

  it('Corpo com campos extras no aceite (ex: valor, status) é rejeitado com 400', async () => {
    const dataEvento = new Date(Date.now() + 86400000 * 25).toISOString();
    const dataValidade = new Date(Date.now() + 86400000 * 10).toISOString();

    const resEvento = await request(app.getHttpServer())
      .post('/eventos')
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .send({
        nome: 'Evento DTO Check',
        data: dataEvento,
        municipioId: 3550308,
      })
      .expect(201);

    const resSolicitacao = await request(app.getHttpServer())
      .post('/solicitacoes')
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .send({
        eventoId: resEvento.body.id,
        fornecedorId: fornecedorFPerfilId,
        mensagem: 'Orçamento',
      })
      .expect(201);

    const resProposta = await request(app.getHttpServer())
      .post(`/solicitacoes/${resSolicitacao.body.id}/propostas`)
      .set('Authorization', `Bearer ${tokenFornF}`)
      .send({
        valor: 3000,
        descricao: 'Proposta Teste',
        validaAte: dataValidade,
      })
      .expect(201);

    const propostaId = resProposta.body.id;

    // Tenta enviar com campo 'valor'
    await request(app.getHttpServer())
      .post(`/propostas/${propostaId}/aceitar`)
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .send({ valor: 100 })
      .expect(400);

    // Tenta enviar com campo 'status'
    await request(app.getHttpServer())
      .post(`/propostas/${propostaId}/aceitar`)
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .send({ status: 'ACEITA' })
      .expect(400);
  });
});
