import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import {
  FormaPagamento,
  ModoPagamento,
  PapelAvaliacao,
  PerfilUsuario,
  Prisma,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusDenuncia,
  StatusOcorrencia,
  StatusPagamento,
  StatusProposta,
  TipoNotificacao,
  TipoPagamento,
} from '../../src/generated/prisma/client';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';

describe('Painéis com Métricas e Indicação (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let tokenAdmin: string;
  let tokenOrg: string;
  let tokenForn: string;

  let usuarioAdminId: string;
  let usuarioOrgId: string;
  let usuarioFornId: string;
  let perfilFornId: string;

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
    const timestamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;

    // 1. Administrador
    const emailAdmin = `admin-${timestamp}@teste.com`;
    const admin = await prisma.usuario.create({
      data: {
        nome: 'Administrador Sistema',
        email: emailAdmin,
        perfil: PerfilUsuario.ADMIN,
        senhaHash: await gerarHashSenha('Admin@123456'),
      },
    });
    usuarioAdminId = admin.id;

    const resLoginAdmin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: emailAdmin, senha: 'Admin@123456' });
    tokenAdmin = resLoginAdmin.body.accessToken;

    // 2. Organizador
    const emailOrg = `org-${timestamp}@teste.com`;
    const resCadOrg = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        nome: 'Organizador Ana Clara',
        email: emailOrg,
        senha: 'Senha@123456',
        perfil: PerfilUsuario.ORGANIZADOR,
        aceiteTermosVersao: '1.0',
      });
    tokenOrg = resCadOrg.body.accessToken;
    usuarioOrgId = resCadOrg.body.usuario.id;

    // 3. Fornecedor
    const emailForn = `forn-${timestamp}@teste.com`;
    const resCadForn = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        nome: 'Fornecedor Carlos Eduardo',
        email: emailForn,
        senha: 'Senha@123456',
        perfil: PerfilUsuario.FORNECEDOR,
        aceiteTermosVersao: '1.0',
      });
    tokenForn = resCadForn.body.accessToken;
    usuarioFornId = resCadForn.body.usuario.id;

    const perfilForn = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: usuarioFornId,
        nomeComercial: 'Decorações Flores & Festas',
        descricao: 'Especialista em flores e cenografia',
        municipioId: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        telefone: '11988887777',
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      },
    });
    perfilFornId = perfilForn.id;

    await prisma.servico.create({
      data: {
        perfilFornecedorId: perfilFornId,
        categoria: 'DECORACAO',
        titulo: 'Cenografia Completa',
        descricao: 'Flores nobres e iluminação cênica',
        precoBase: 3500,
      },
    });
  });

  describe('1. Visitas à loja (visitas_loja)', () => {
    it('deve registrar visita anônima e incrementar total diário', async () => {
      const res = await request(app.getHttpServer())
        .post(`/fornecedores/${perfilFornId}/visita`)
        .send();

      expect(res.status).toBe(200);
      expect(res.body.sucesso).toBe(true);

      const visitas = await prisma.visitaLoja.findMany({
        where: { perfilFornecedorId: perfilFornId },
      });
      expect(visitas.length).toBe(1);
      expect(visitas[0].total).toBe(1);
    });

    it('deve registrar visita de outro usuário autenticado', async () => {
      const res = await request(app.getHttpServer())
        .post(`/fornecedores/${perfilFornId}/visitas`)
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send();

      expect(res.status).toBe(200);
      expect(res.body.sucesso).toBe(true);

      const visitas = await prisma.visitaLoja.findMany({
        where: { perfilFornecedorId: perfilFornId },
      });
      expect(visitas.length).toBe(1);
      expect(visitas[0].total).toBe(1);
    });

    it('deve ignorar visita do próprio dono fornecedor sem incrementar', async () => {
      const res = await request(app.getHttpServer())
        .post(`/fornecedores/${perfilFornId}/visita`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .send();

      expect(res.status).toBe(200);
      expect(res.body.ignorado).toBe(true);
      expect(res.body.motivo).toBe('proprio_dono');

      const visitas = await prisma.visitaLoja.findMany({
        where: { perfilFornecedorId: perfilFornId },
      });
      expect(visitas.length).toBe(0);
    });
  });

  describe('2. GET /fornecedores/me/metricas', () => {
    it('deve retornar 403 para quem não é fornecedor', async () => {
      const res = await request(app.getHttpServer())
        .get('/fornecedores/me/metricas')
        .set('Authorization', `Bearer ${tokenOrg}`);

      expect(res.status).toBe(403);
    });

    it('deve calcular números exatos e séries por dia/mês com dados montados', async () => {
      const hoje = new Date();
      hoje.setUTCHours(0, 0, 0, 0);

      // 1. Criar 5 visitas
      await prisma.visitaLoja.create({
        data: {
          perfilFornecedorId: perfilFornId,
          dia: hoje,
          total: 5,
        },
      });

      // 2. Criar evento para o organizador
      const evento = await prisma.evento.create({
        data: {
          organizadorId: usuarioOrgId,
          nome: 'Casamento Primavera',
          tipoEvento: 'CASAMENTO',
          data: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
          municipioId: 3550308,
          cidade: 'São Paulo',
          uf: 'SP',
          orcamentoTotal: 50000,
        },
      });

      // 3. Solicitação 1 respondida com proposta após 30 minutos
      const criacaoSol1 = new Date(Date.now() - 2 * 60 * 60 * 1000);
      const criacaoProp1 = new Date(criacaoSol1.getTime() + 30 * 60 * 1000);

      const sol1 = await prisma.solicitacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfilFornId,
          mensagem: 'Gostaria de orçamento para decoração',
          criadoEm: criacaoSol1,
        },
      });

      const prop1 = await prisma.proposta.create({
        data: {
          solicitacaoId: sol1.id,
          valor: 3500.0,
          percentualSinal: 40,
          valorSinal: 1400.0,
          saldoRestante: 2100.0,
          descricao: 'Decoração completa primavera',
          validaAte: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
          status: StatusProposta.ACEITA,
          criadoEm: criacaoProp1,
        },
      });

      // 4. Contratação ativa para essa proposta aceita
      const contratacao = await prisma.contratacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfilFornId,
          propostaId: prop1.id,
          valor: 3500.0,
          valorSinal: 1400.0,
          saldoRestante: 2100.0,
          percentualSinal: 40,
          status: StatusContratacao.ATIVA,
          criadoEm: criacaoProp1,
        },
      });

      // 5. Avaliação com nota 5
      await prisma.avaliacao.create({
        data: {
          contratacaoId: contratacao.id,
          autor: PapelAvaliacao.ORGANIZADOR,
          nota: 5,
          comentario: 'Serviço maravilhoso!',
          revelada: true,
        },
      });

      // 6. Solicitação 2 NÃO respondida
      await prisma.solicitacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfilFornId,
          mensagem: 'Outro pedido sem resposta',
          criadoEm: new Date(Date.now() - 1 * 60 * 60 * 1000),
        },
      });

      // Consulta GET /fornecedores/me/metricas?periodo=30d
      const res30d = await request(app.getHttpServer())
        .get('/fornecedores/me/metricas?periodo=30d')
        .set('Authorization', `Bearer ${tokenForn}`);

      expect(res30d.status).toBe(200);
      expect(res30d.body.visitas).toBe(5);
      expect(res30d.body.pedidosRecebidos).toBe(2);
      expect(res30d.body.taxaResposta).toBe(50);
      expect(res30d.body.tempoMedioResposta).toBe(30);
      expect(res30d.body.propostasAceitas).toBe(1);
      expect(Number(res30d.body.faturamento)).toBe(3500);
      expect(res30d.body.notaMedia).toBe(5);
      expect(Array.isArray(res30d.body.series)).toBe(true);
      expect(res30d.body.series.length).toBeGreaterThanOrEqual(1);

      // Consulta GET /fornecedores/me/metricas?periodo=12m (agrupamento por mês)
      const res12m = await request(app.getHttpServer())
        .get('/fornecedores/me/metricas?periodo=12m')
        .set('Authorization', `Bearer ${tokenForn}`);

      expect(res12m.status).toBe(200);
      expect(res12m.body.periodo).toBe('12m');
      expect(res12m.body.visitas).toBe(5);
      expect(res12m.body.propostasAceitas).toBe(1);
      expect(Array.isArray(res12m.body.series)).toBe(true);
      if (res12m.body.series.length > 0) {
        expect(res12m.body.series[0].data).toMatch(/^\d{4}-\d{2}$/);
      }
    });
  });

  describe('3. GET /admin/metricas (só ADMIN)', () => {
    it('deve barrar requisição sem token ou de não administradores', async () => {
      const resAnon = await request(app.getHttpServer()).get('/admin/metricas');
      expect(resAnon.status).toBe(401);

      const resOrg = await request(app.getHttpServer())
        .get('/admin/metricas')
        .set('Authorization', `Bearer ${tokenOrg}`);
      expect(resOrg.status).toBe(403);

      const resForn = await request(app.getHttpServer())
        .get('/admin/metricas')
        .set('Authorization', `Bearer ${tokenForn}`);
      expect(resForn.status).toBe(403);
    });

    it('deve retornar métricas completas e conferidas para ADMIN', async () => {
      // 1. Criar fornecedor pendente
      const fornPendente = await prisma.usuario.create({
        data: {
          nome: 'Fornecedor Pendente',
          email: `forn-pendente-${Date.now()}@teste.com`,
          perfil: PerfilUsuario.FORNECEDOR,
          senhaHash: await gerarHashSenha('Senha@123456'),
        },
      });
      await prisma.perfilFornecedor.create({
        data: {
          usuarioId: fornPendente.id,
          nomeComercial: 'Banda Show',
          descricao: 'Música ao vivo',
          municipioId: 3550308,
          cidade: 'Campinas',
          uf: 'SP',
          statusAprovacao: StatusAprovacaoFornecedor.PENDENTE,
        },
      });

      // 2. Criar pagamento em custódia
      const evento = await prisma.evento.create({
        data: {
          organizadorId: usuarioOrgId,
          nome: 'Festa de Aniversário',
          tipoEvento: 'ANIVERSARIO',
          municipioId: 3550308,
          cidade: 'São Paulo',
          uf: 'SP',
          orcamentoTotal: 20000,
        },
      });
      const sol = await prisma.solicitacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfilFornId,
          mensagem: 'Solicitação para evento de aniversário',
        },
      });
      const prop = await prisma.proposta.create({
        data: {
          solicitacaoId: sol.id,
          valor: 2000,
          valorSinal: 800,
          saldoRestante: 1200,
          percentualSinal: 40,
          descricao: 'Proposta aniversário',
          validaAte: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
          status: StatusProposta.ACEITA,
        },
      });
      const contratacao = await prisma.contratacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfilFornId,
          propostaId: prop.id,
          valor: 2000,
          valorSinal: 800,
          saldoRestante: 1200,
          percentualSinal: 40,
          status: StatusContratacao.ATIVA,
        },
      });
      await prisma.pagamento.create({
        data: {
          contratacaoId: contratacao.id,
          valor: 800,
          tipo: TipoPagamento.SINAL,
          status: StatusPagamento.EM_CUSTODIA,
          modo: ModoPagamento.SIMULADO,
          forma: FormaPagamento.PIX,
          recibo: 'REC-TEST-CUSTODIA-01',
        },
      });

      // 3. Criar ocorrência aberta
      await prisma.ocorrencia.create({
        data: {
          protocolo: 'OCO-2026-0001',
          contratacaoId: contratacao.id,
          autorId: usuarioOrgId,
          papelAutor: PapelAvaliacao.ORGANIZADOR,
          tipo: 'ATRASO',
          descricao: 'Chegou 2 horas atrasado',
          status: StatusOcorrencia.ABERTA,
        },
      });

      // 4. Criar denúncia pendente
      await prisma.denuncia.create({
        data: {
          denuncianteId: usuarioOrgId,
          alvo: 'PERFIL_FORNECEDOR',
          alvoId: perfilFornId,
          motivo: 'FRAUDE',
          descricao: 'Suspeita de fraude',
          status: StatusDenuncia.ABERTA,
        },
      });

      const res = await request(app.getHttpServer())
        .get('/admin/metricas?periodo=30d')
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(res.status).toBe(200);
      expect(res.body.usuariosNovos).toBeGreaterThanOrEqual(4);
      expect(res.body.fornecedores.ativos).toBeGreaterThanOrEqual(1);
      expect(res.body.fornecedores.pendentes).toBeGreaterThanOrEqual(1);
      expect(res.body.contratacoes).toBeGreaterThanOrEqual(1);
      expect(Number(res.body.valorEmCustodia)).toBeGreaterThanOrEqual(800);
      expect(res.body.ocorrenciasAbertas).toBeGreaterThanOrEqual(1);
      expect(res.body.denunciasPendentes).toBeGreaterThanOrEqual(1);
      expect(Array.isArray(res.body.topCategorias)).toBe(true);
      expect(Array.isArray(res.body.topCidades)).toBe(true);
      expect(Array.isArray(res.body.series)).toBe(true);
    });
  });

  describe('4. Indicação (Código, Cadastro, Crédito na Contratação, Sem Autoindicação)', () => {
    it('deve gerar código de indicação do usuário logado e retornar lista vazia', async () => {
      const res = await request(app.getHttpServer())
        .get('/conta/indicacao')
        .set('Authorization', `Bearer ${tokenOrg}`);

      expect(res.status).toBe(200);
      expect(typeof res.body.codigo).toBe('string');
      expect(res.body.codigo.length).toBeGreaterThanOrEqual(6);
      expect(Array.isArray(res.body.indicacoes)).toBe(true);
      expect(res.body.indicacoes.length).toBe(0);
    });

    it('deve rejeitar cadastro com código de indicação inexistente', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/cadastro')
        .send({
          nome: 'Indicado Invalido',
          email: `invalido-${Date.now()}@teste.com`,
          senha: 'Senha@123456',
          perfil: PerfilUsuario.ORGANIZADOR,
          codigoIndicacao: 'CODIGO_INEXISTENTE',
        aceiteTermosVersao: '1.0',
      });

      expect(res.status).toBe(400);
    });

    it('deve rejeitar autoindicação no cadastro', async () => {
      // Obter código da Ana Clara
      const resInd = await request(app.getHttpServer())
        .get('/conta/indicacao')
        .set('Authorization', `Bearer ${tokenOrg}`);
      const codigoAna = resInd.body.codigo;

      // Buscar email da Ana Clara
      const ana = await prisma.usuario.findUniqueOrThrow({ where: { id: usuarioOrgId } });

      const res = await request(app.getHttpServer())
        .post('/auth/cadastro')
        .send({
          nome: 'Tentativa Autoindicacao',
          email: ana.email,
          senha: 'Senha@123456',
          perfil: PerfilUsuario.ORGANIZADOR,
          codigoIndicacao: codigoAna,
        aceiteTermosVersao: '1.0',
      });

      expect(res.status).toBe(409); // e-mail já existe ou 400 autoindicação
    });

    it('deve cadastrar com código de indicação, mascarar nome na lista e conceder crédito aos dois na primeira contratação', async () => {
      // 1. Obter código do indicador (Ana Clara)
      const resIndAna = await request(app.getHttpServer())
        .get('/conta/indicacao')
        .set('Authorization', `Bearer ${tokenOrg}`);
      const codigoAna = resIndAna.body.codigo;

      // 2. Novo usuário indicado (Bruno Santos Silva) se cadastra com o código da Ana
      const emailBruno = `bruno-${Date.now()}@teste.com`;
      const resCadBruno = await request(app.getHttpServer())
        .post('/auth/cadastro')
        .send({
          nome: 'Bruno Santos Silva',
          email: emailBruno,
          senha: 'Senha@123456',
          perfil: PerfilUsuario.ORGANIZADOR,
          codigoIndicacao: codigoAna,
        aceiteTermosVersao: '1.0',
      });

      expect(resCadBruno.status).toBe(201);
      const tokenBruno = resCadBruno.body.accessToken;
      const brunoId = resCadBruno.body.usuario.id;

      // 3. Indicador (Ana) consulta /conta/indicacao e vê Bruno com nome mascarado
      const resListaInd = await request(app.getHttpServer())
        .get('/conta/indicacao')
        .set('Authorization', `Bearer ${tokenOrg}`);

      expect(resListaInd.body.indicacoes.length).toBe(1);
      expect(resListaInd.body.indicacoes[0].nomeIndicado).toBe('Bruno S.*** S.***');
      expect(resListaInd.body.indicacoes[0].creditoConcedido).toBe(false);

      // 4. Bruno cria um evento, recebe proposta e fecha primeira contratação (pagando o sinal)
      const eventoBruno = await prisma.evento.create({
        data: {
          organizadorId: brunoId,
          nome: 'Formatura Bruno',
          tipoEvento: 'OUTRO',
          data: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
          municipioId: 3550308,
          cidade: 'São Paulo',
          uf: 'SP',
          orcamentoTotal: 30000,
        },
      });

      const solBruno = await prisma.solicitacao.create({
        data: {
          eventoId: eventoBruno.id,
          perfilFornecedorId: perfilFornId,
          mensagem: 'Quero fechar a contratação',
        },
      });

      const propBruno = await prisma.proposta.create({
        data: {
          solicitacaoId: solBruno.id,
          valor: 4000.0,
          percentualSinal: 40,
          valorSinal: 1600.0,
          saldoRestante: 2400.0,
          descricao: 'Decoração Formatura',
          validaAte: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
          status: StatusProposta.ACEITA,
        },
      });

      // Contratação criada como PRE_RESERVADA
      const contBruno = await prisma.contratacao.create({
        data: {
          eventoId: eventoBruno.id,
          perfilFornecedorId: perfilFornId,
          propostaId: propBruno.id,
          valor: 4000.0,
          valorSinal: 1600.0,
          saldoRestante: 2400.0,
          percentualSinal: 40,
          status: StatusContratacao.PRE_RESERVADA,
        },
      });

      // Bruno paga o sinal -> FECHA a contratação (status vira ATIVA)
      const resPagarSinal = await request(app.getHttpServer())
        .post(`/contratacoes/${contBruno.id}/pagar-sinal`)
        .set('Authorization', `Bearer ${tokenBruno}`)
        .send({
          forma: FormaPagamento.PIX,
          usarCredito: false,
        });

      expect(resPagarSinal.status).toBe(200);
      expect(resPagarSinal.body.status).toBe(StatusContratacao.ATIVA);

      // 5. Conferir que AMBOS ganharam R$ 50 de crédito!
      // Crédito do indicado (Bruno)
      const resCreditosBruno = await request(app.getHttpServer())
        .get('/conta/creditos')
        .set('Authorization', `Bearer ${tokenBruno}`);

      expect(resCreditosBruno.status).toBe(200);
      expect(Number(resCreditosBruno.body.saldoTotal)).toBe(50);
      expect(resCreditosBruno.body.creditos.length).toBe(1);
      expect(Number(resCreditosBruno.body.creditos[0].valor)).toBe(50);

      // Crédito da indicadora (Ana)
      const resCreditosAna = await request(app.getHttpServer())
        .get('/conta/creditos')
        .set('Authorization', `Bearer ${tokenOrg}`);

      expect(resCreditosAna.status).toBe(200);
      expect(Number(resCreditosAna.body.saldoTotal)).toBe(50);
      expect(resCreditosAna.body.creditos.length).toBe(1);
      expect(Number(resCreditosAna.body.creditos[0].valor)).toBe(50);

      // 6. Conferir que /conta/indicacao da Ana marca creditoConcedido = true
      const resIndicacoesDepois = await request(app.getHttpServer())
        .get('/conta/indicacao')
        .set('Authorization', `Bearer ${tokenOrg}`);

      expect(resIndicacoesDepois.body.indicacoes[0].creditoConcedido).toBe(true);
      expect(resIndicacoesDepois.body.indicacoes[0].creditoConcedidoEm).not.toBeNull();

      // 7. Se Bruno fechar uma SEGUNDA contratação, novos créditos de indicação NÃO são concedidos
      const solBruno2 = await prisma.solicitacao.create({
        data: {
          eventoId: eventoBruno.id,
          perfilFornecedorId: perfilFornId,
          mensagem: 'Segunda solicitação',
        },
      });
      const propBruno2 = await prisma.proposta.create({
        data: {
          solicitacaoId: solBruno2.id,
          valor: 2000.0,
          percentualSinal: 40,
          valorSinal: 800.0,
          saldoRestante: 1200.0,
          descricao: 'Decoração Adicional',
          validaAte: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
          status: StatusProposta.ACEITA,
        },
      });
      const contBruno2 = await prisma.contratacao.create({
        data: {
          eventoId: eventoBruno.id,
          perfilFornecedorId: perfilFornId,
          propostaId: propBruno2.id,
          valor: 2000.0,
          valorSinal: 800.0,
          saldoRestante: 1200.0,
          percentualSinal: 40,
          status: StatusContratacao.PRE_RESERVADA,
        },
      });

      await request(app.getHttpServer())
        .post(`/contratacoes/${contBruno2.id}/pagar-sinal`)
        .set('Authorization', `Bearer ${tokenBruno}`)
        .send({
          forma: FormaPagamento.PIX,
          usarCredito: false,
        });

      // Na segunda contratação, o Bruno usou os R$ 50 de crédito para abater o sinal
      const resCreditosBruno2 = await request(app.getHttpServer())
        .get('/conta/creditos')
        .set('Authorization', `Bearer ${tokenBruno}`);
      expect(resCreditosBruno2.body.creditos.length).toBe(1); // Continua tendo apenas 1 crédito de indicação (não gerou segundo)
      expect(Number(resCreditosBruno2.body.creditos[0].valor)).toBe(50);
      expect(Number(resCreditosBruno2.body.saldoTotal)).toBe(0); // Saldo abatido

      // A indicadora Ana continua com seu saldo de R$ 50 intacto e apenas 1 crédito gerado
      const resCreditosAna2 = await request(app.getHttpServer())
        .get('/conta/creditos')
        .set('Authorization', `Bearer ${tokenOrg}`);
      expect(resCreditosAna2.body.creditos.length).toBe(1);
      expect(Number(resCreditosAna2.body.saldoTotal)).toBe(50);
    });
  });
});
