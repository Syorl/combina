import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import {
  PerfilUsuario,
  SituacaoRespostaMudancaData,
  StatusContratacao,
  StatusMudancaData,
  StatusOcorrencia,
  StatusPagamento,
  TipoOcorrencia,
} from '../../src/generated/prisma/client';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';

describe('Ajustes Ocorrências e Mudança de Data (Integração HTTP - f6-15)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let tokenAdmin: string;
  let tokenOrg1: string;
  let tokenOrg2: string;
  let tokenForn1: string;
  let tokenForn2: string;

  let usuarioOrg1Id: string;
  let usuarioOrg2Id: string;
  let usuarioForn1Id: string;
  let usuarioForn2Id: string;

  let perfilForn1Id: string;
  let perfilForn2Id: string;

  let eventoId: string;
  let contratacaoId: string;
  let ocorrenciaId: string;
  let pedidoMudancaDataId: string;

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
    const timestamp = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;

    // 1. Criar e autenticar Admin
    const emailAdmin = `admin-${timestamp}@teste.com`;
    await prisma.usuario.create({
      data: {
        nome: 'Admin Plataforma',
        email: emailAdmin,
        perfil: PerfilUsuario.ADMIN,
        senhaHash: await gerarHashSenha('Admin@123456'),
      },
    });

    const resLoginAdmin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: emailAdmin, senha: 'Admin@123456' });
    tokenAdmin = resLoginAdmin.body.accessToken;

    // 2. Cadastrar Organizador 1
    const emailOrg1 = `org1-${timestamp}@teste.com`;
    const resOrg1 = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        nome: 'Organizador Dono',
        email: emailOrg1,
        senha: 'Senha@123456',
        perfil: PerfilUsuario.ORGANIZADOR,
        aceiteTermosVersao: '1.0',
      });
    tokenOrg1 = resOrg1.body.accessToken;
    usuarioOrg1Id = resOrg1.body.usuario.id;

    // 3. Cadastrar Organizador 2 (terceiro)
    const emailOrg2 = `org2-${timestamp}@teste.com`;
    const resOrg2 = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        nome: 'Organizador Terceiro',
        email: emailOrg2,
        senha: 'Senha@123456',
        perfil: PerfilUsuario.ORGANIZADOR,
        aceiteTermosVersao: '1.0',
      });
    tokenOrg2 = resOrg2.body.accessToken;
    usuarioOrg2Id = resOrg2.body.usuario.id;

    // 4. Cadastrar Fornecedor 1
    const emailForn1 = `forn1-${timestamp}@teste.com`;
    const resForn1 = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        nome: 'Fornecedor Titular',
        email: emailForn1,
        senha: 'Senha@123456',
        perfil: PerfilUsuario.FORNECEDOR,
        aceiteTermosVersao: '1.0',
      });
    tokenForn1 = resForn1.body.accessToken;
    usuarioForn1Id = resForn1.body.usuario.id;

    const perfilForn1 = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: usuarioForn1Id,
        nomeComercial: 'Buffet Delícia F15',
        descricao: 'Buffet para casamentos e formaturas',
        municipioId: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        telefone: '11988881111',
        statusAprovacao: 'APROVADO',
      },
    });
    perfilForn1Id = perfilForn1.id;

    // 5. Cadastrar Fornecedor 2 (terceiro)
    const emailForn2 = `forn2-${timestamp}@teste.com`;
    const resForn2 = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        nome: 'Fornecedor Terceiro',
        email: emailForn2,
        senha: 'Senha@123456',
        perfil: PerfilUsuario.FORNECEDOR,
        aceiteTermosVersao: '1.0',
      });
    tokenForn2 = resForn2.body.accessToken;
    usuarioForn2Id = resForn2.body.usuario.id;

    const perfilForn2 = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: usuarioForn2Id,
        nomeComercial: 'Decoração Express F15',
        descricao: 'Decoração floral',
        municipioId: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        telefone: '11988882222',
        statusAprovacao: 'APROVADO',
      },
    });
    perfilForn2Id = perfilForn2.id;

    // 6. Criar Evento passado (há 2 dias) para permitir ocorrência
    const dataPassada = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    const evento = await prisma.evento.create({
      data: {
        organizadorId: usuarioOrg1Id,
        nome: 'Casamento Lucas e Mariana',
        data: dataPassada,
        municipioId: 3550308,
        bairro: 'Moema',
        status: 'ATIVO',
      },
    });
    eventoId = evento.id;

    // 7. Criar Solicitação, Proposta e Contratação
    const solicitacao = await prisma.solicitacao.create({
      data: {
        eventoId,
        perfilFornecedorId: perfilForn1Id,
        mensagem: 'Contratação de buffet',
        status: 'CONTRATADA',
      },
    });

    const proposta = await prisma.proposta.create({
      data: {
        solicitacaoId: solicitacao.id,
        valor: 5000,
        percentualSinal: 40,
        valorSinal: 2000,
        saldoRestante: 3000,
        descricao: 'Buffet Completo 3 Tempos',
        validaAte: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
        status: 'ACEITA',
      },
    });

    const contratacao = await prisma.contratacao.create({
      data: {
        propostaId: proposta.id,
        eventoId,
        perfilFornecedorId: perfilForn1Id,
        valor: 5000,
        percentualSinal: 40,
        valorSinal: 2000,
        saldoRestante: 3000,
        status: StatusContratacao.ATIVA,
        sinalPagoEm: new Date(),
      },
    });
    contratacaoId = contratacao.id;

    // 8. Pagamentos (R$ 2000 em custódia + R$ 3000 em custódia = R$ 5000 congelados)
    await prisma.pagamento.createMany({
      data: [
        {
          contratacaoId,
          tipo: 'SINAL',
          modo: 'SIMULADO',
          forma: 'PIX',
          valor: 2000,
          status: StatusPagamento.EM_CUSTODIA,
        },
        {
          contratacaoId,
          tipo: 'SALDO',
          modo: 'SIMULADO',
          forma: 'CARTAO',
          valor: 3000,
          status: StatusPagamento.EM_CUSTODIA,
        },
      ],
    });

    // 9. Criar Ocorrência com histórico
    const seq = Math.floor(Math.random() * 9000 + 1000);
    const ocorrencia = await prisma.ocorrencia.create({
      data: {
        protocolo: `OC-${seq}`,
        contratacaoId,
        autorId: usuarioOrg1Id,
        papelAutor: 'ORGANIZADOR',
        tipo: TipoOcorrencia.QUALIDADE_DIVERGENTE,
        descricao: 'Itens do buffet vieram frios e faltou bolo.',
        status: StatusOcorrencia.ABERTA,
        historico: {
          create: {
            atorId: usuarioOrg1Id,
            titulo: 'Ocorrência aberta',
            descricao: 'Itens do buffet vieram frios e faltou bolo.',
          },
        },
      },
    });
    ocorrenciaId = ocorrencia.id;

    // 10. Criar solicitação de mudança de data e resposta (pedido para Fornecedor 1)
    const solicitacaoMudanca = await prisma.solicitacaoMudancaData.create({
      data: {
        eventoId,
        dataAtual: dataPassada,
        novaDataProposta: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
        status: StatusMudancaData.PENDENTE,
        prazoRespostaEm: new Date(Date.now() + 72 * 60 * 60 * 1000),
      },
    });

    const respostaMudanca = await prisma.respostaMudancaDataFornecedor.create({
      data: {
        solicitacaoMudancaId: solicitacaoMudanca.id,
        contratacaoId,
        perfilFornecedorId: perfilForn1Id,
        situacao: SituacaoRespostaMudancaData.PENDENTE,
      },
    });
    pedidoMudancaDataId = respostaMudanca.id;
  });

  describe('1. GET /ocorrencias/:id para ADMIN e partes (terceiro → 404)', () => {
    it('admin consegue visualizar qualquer ocorrência com histórico, pagamentos e valor congelado', async () => {
      const res = await request(app.getHttpServer())
        .get(`/ocorrencias/${ocorrenciaId}`)
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(ocorrenciaId);
      expect(res.body.valorCongelado).toBe('5000.00');
      expect(Array.isArray(res.body.historico)).toBe(true);
      expect(res.body.historico.length).toBeGreaterThanOrEqual(1);
      expect(res.body.contratacao.pagamentos).toHaveLength(2);
    });

    it('organizador dono da ocorrência consegue visualizar seus detalhes', async () => {
      const res = await request(app.getHttpServer())
        .get(`/ocorrencias/${ocorrenciaId}`)
        .set('Authorization', `Bearer ${tokenOrg1}`);

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(ocorrenciaId);
      expect(res.body.valorCongelado).toBe('5000.00');
    });

    it('fornecedor da contratação consegue visualizar a ocorrência', async () => {
      const res = await request(app.getHttpServer())
        .get(`/ocorrencias/${ocorrenciaId}`)
        .set('Authorization', `Bearer ${tokenForn1}`);

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(ocorrenciaId);
      expect(res.body.valorCongelado).toBe('5000.00');
    });

    it('terceiro (outro organizador) recebe 404 ao tentar acessar ocorrência alheia', async () => {
      const res = await request(app.getHttpServer())
        .get(`/ocorrencias/${ocorrenciaId}`)
        .set('Authorization', `Bearer ${tokenOrg2}`);

      expect(res.status).toBe(404);
      expect(res.body.message).toContain('Ocorrência não encontrada');
    });

    it('terceiro (outro fornecedor) recebe 404 ao tentar acessar ocorrência alheia', async () => {
      const res = await request(app.getHttpServer())
        .get(`/ocorrencias/${ocorrenciaId}`)
        .set('Authorization', `Bearer ${tokenForn2}`);

      expect(res.status).toBe(404);
      expect(res.body.message).toContain('Ocorrência não encontrada');
    });
  });

  describe('2. GET /ocorrencias (minhas ocorrências para organizador e fornecedor)', () => {
    it('organizador lista suas ocorrências com paginação e valor congelado', async () => {
      const res = await request(app.getHttpServer())
        .get('/ocorrencias')
        .set('Authorization', `Bearer ${tokenOrg1}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('dados');
      expect(res.body).toHaveProperty('total');
      expect(res.body.total).toBeGreaterThanOrEqual(1);
      expect(Array.isArray(res.body.dados)).toBe(true);

      const item = res.body.dados.find((oc: any) => oc.id === ocorrenciaId);
      expect(item).toBeDefined();
      expect(item.valorCongelado).toBe('5000.00');
      expect(Array.isArray(item.historico)).toBe(true);
      expect(Array.isArray(item.contratacao.pagamentos)).toBe(true);
    });

    it('fornecedor lista as ocorrências vinculadas aos seus serviços', async () => {
      const res = await request(app.getHttpServer())
        .get('/ocorrencias')
        .set('Authorization', `Bearer ${tokenForn1}`);

      expect(res.status).toBe(200);
      expect(res.body.total).toBeGreaterThanOrEqual(1);
      const item = res.body.dados.find((oc: any) => oc.id === ocorrenciaId);
      expect(item).toBeDefined();
      expect(item.valorCongelado).toBe('5000.00');
    });

    it('filtra minhas ocorrências por status', async () => {
      const resAberta = await request(app.getHttpServer())
        .get('/ocorrencias')
        .query({ status: 'ABERTA' })
        .set('Authorization', `Bearer ${tokenOrg1}`);

      expect(resAberta.status).toBe(200);
      expect(resAberta.body.total).toBeGreaterThanOrEqual(1);

      const resResolvida = await request(app.getHttpServer())
        .get('/ocorrencias')
        .query({ status: 'RESOLVIDA' })
        .set('Authorization', `Bearer ${tokenOrg1}`);

      expect(resResolvida.status).toBe(200);
      expect(resResolvida.body.total).toBe(0);
      expect(resResolvida.body.dados).toHaveLength(0);
    });

    it('usuário sem ocorrências recebe lista vazia', async () => {
      const res = await request(app.getHttpServer())
        .get('/ocorrencias')
        .set('Authorization', `Bearer ${tokenOrg2}`);

      expect(res.status).toBe(200);
      expect(res.body.total).toBe(0);
      expect(res.body.dados).toHaveLength(0);
    });
  });

  describe('3. GET /fornecedores/pedidos-mudanca-data (listagem do fornecedor)', () => {
    it('fornecedor lista seus pedidos de mudança de data pendentes e respondidos', async () => {
      const res = await request(app.getHttpServer())
        .get('/fornecedores/pedidos-mudanca-data')
        .set('Authorization', `Bearer ${tokenForn1}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(1);

      const pedido = res.body.find((p: any) => p.id === pedidoMudancaDataId);
      expect(pedido).toBeDefined();
      expect(pedido.situacao).toBe(SituacaoRespostaMudancaData.PENDENTE);
      expect(pedido.solicitacaoMudanca).toBeDefined();
      expect(pedido.solicitacaoMudanca.evento).toBeDefined();
      expect(pedido.solicitacaoMudanca.evento.organizador).toBeDefined();
      expect(pedido.contratacao).toBeDefined();
    });

    it('filtra pedidos de mudança de data por situação', async () => {
      const resPendentes = await request(app.getHttpServer())
        .get('/fornecedores/pedidos-mudanca-data')
        .query({ situacao: 'PENDENTE' })
        .set('Authorization', `Bearer ${tokenForn1}`);

      expect(resPendentes.status).toBe(200);
      expect(resPendentes.body.length).toBeGreaterThanOrEqual(1);

      const resIndisp = await request(app.getHttpServer())
        .get('/fornecedores/pedidos-mudanca-data')
        .query({ situacao: 'INDISPONIVEL' })
        .set('Authorization', `Bearer ${tokenForn1}`);

      expect(resIndisp.status).toBe(200);
      expect(resIndisp.body).toHaveLength(0);
    });

    it('organizador recebe 403 Forbidden ao tentar acessar rota de fornecedor', async () => {
      const res = await request(app.getHttpServer())
        .get('/fornecedores/pedidos-mudanca-data')
        .set('Authorization', `Bearer ${tokenOrg1}`);

      expect(res.status).toBe(403);
    });

    it('fornecedor sem pedidos recebe lista vazia', async () => {
      const res = await request(app.getHttpServer())
        .get('/fornecedores/pedidos-mudanca-data')
        .set('Authorization', `Bearer ${tokenForn2}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveLength(0);
    });
  });

  describe('4. GET /fornecedores/pedidos-mudanca-data/:id (detalhes para o fornecedor dono)', () => {
    it('fornecedor titular acessa detalhes do seu pedido com sucesso (200)', async () => {
      const res = await request(app.getHttpServer())
        .get(`/fornecedores/pedidos-mudanca-data/${pedidoMudancaDataId}`)
        .set('Authorization', `Bearer ${tokenForn1}`);

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(pedidoMudancaDataId);
      expect(res.body.situacao).toBe(SituacaoRespostaMudancaData.PENDENTE);
      expect(res.body.solicitacaoMudanca.evento.nome).toBe('Casamento Lucas e Mariana');
      expect(res.body.solicitacaoMudanca.evento.organizador.nome).toBe('Organizador Dono');
      expect(res.body.contratacao.valor).toBeDefined();
    });

    it('outro fornecedor (terceiro) recebe 404 ao tentar acessar pedido alheio', async () => {
      const res = await request(app.getHttpServer())
        .get(`/fornecedores/pedidos-mudanca-data/${pedidoMudancaDataId}`)
        .set('Authorization', `Bearer ${tokenForn2}`);

      expect(res.status).toBe(404);
      expect(res.body.message).toContain('Pedido de mudança de data não encontrado');
    });

    it('retorna 404 para id de pedido inexistente', async () => {
      const idInexistente = '00000000-0000-0000-0000-000000000000';
      const res = await request(app.getHttpServer())
        .get(`/fornecedores/pedidos-mudanca-data/${idInexistente}`)
        .set('Authorization', `Bearer ${tokenForn1}`);

      expect(res.status).toBe(404);
    });
  });

  describe('5. GET /admin/ocorrencias com histórico, pagamentos e valor congelado', () => {
    it('admin lista ocorrências contendo histórico, pagamentos e valorCongelado', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin/ocorrencias')
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('dados');
      expect(res.body.total).toBeGreaterThanOrEqual(1);

      const oc = res.body.dados.find((item: any) => item.id === ocorrenciaId);
      expect(oc).toBeDefined();
      expect(oc.valorCongelado).toBe('5000.00');
      expect(Array.isArray(oc.historico)).toBe(true);
      expect(oc.historico.length).toBeGreaterThanOrEqual(1);
      expect(Array.isArray(oc.contratacao.pagamentos)).toBe(true);
      expect(oc.contratacao.pagamentos).toHaveLength(2);
    });

    it('não-admin recebe 403 Forbidden ao tentar acessar /admin/ocorrencias', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin/ocorrencias')
        .set('Authorization', `Bearer ${tokenOrg1}`);

      expect(res.status).toBe(403);
    });
  });

  describe('6. Fila do Admin (GET /admin/fila) com histórico, pagamentos e valor congelado', () => {
    it('admin consulta fila com ocorrências contendo histórico, valor congelado e pagamentos em dados', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin/fila')
        .query({ tipo: 'OCORRENCIA' })
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('dados');
      expect(Array.isArray(res.body.dados)).toBe(true);

      const itemFila = res.body.dados.find((item: any) => item.id === ocorrenciaId);
      expect(itemFila).toBeDefined();
      expect(Array.isArray(itemFila.historico)).toBe(true);
      expect(itemFila.historico.length).toBeGreaterThanOrEqual(1);
      expect(itemFila.dados.valorCongelado).toBe('5000.00');
      expect(Array.isArray(itemFila.dados.pagamentos)).toBe(true);
      expect(itemFila.dados.pagamentos).toHaveLength(2);
    });
  });
});
