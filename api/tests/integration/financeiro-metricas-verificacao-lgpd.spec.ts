import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import {
  FormaPagamento,
  ModoPagamento,
  PerfilUsuario,
  StatusContratacao,
  StatusPagamento,
  StatusProposta,
  StatusVerificacao,
} from '../../src/generated/prisma/client';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';

describe('Financeiro, Métricas, Verificação e LGPD (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let tokenAdmin: string;
  let tokenOrg: string;
  let tokenOrg2: string;
  let tokenForn: string;
  let tokenForn2: string;

  let usuarioAdminId: string;
  let usuarioOrgId: string;
  let usuarioOrg2Id: string;
  let usuarioFornId: string;
  let usuarioForn2Id: string;

  let perfilFornId: string;
  let perfilForn2Id: string;

  let eventoId: string;
  let contratacaoId: string;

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

    // 1. Criar e autenticar Administrador
    const emailAdmin = `admin-${timestamp}@teste.com`;
    const admin = await prisma.usuario.create({
      data: {
        nome: 'Admin Teste',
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

    // 2. Criar e autenticar Organizador Principal
    const emailOrg = `org-${timestamp}@teste.com`;
    const resCadOrg = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        nome: 'Organizador Teste',
        email: emailOrg,
        senha: 'Senha@123456',
        perfil: PerfilUsuario.ORGANIZADOR,
        aceiteTermosVersao: '1.0',
      });
    tokenOrg = resCadOrg.body.accessToken;
    usuarioOrgId = resCadOrg.body.usuario.id;

    // 3. Criar e autenticar Organizador Secundário
    const emailOrg2 = `org2-${timestamp}@teste.com`;
    const resCadOrg2 = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        nome: 'Organizador Dois',
        email: emailOrg2,
        senha: 'Senha@123456',
        perfil: PerfilUsuario.ORGANIZADOR,
        aceiteTermosVersao: '1.0',
      });
    tokenOrg2 = resCadOrg2.body.accessToken;
    usuarioOrg2Id = resCadOrg2.body.usuario.id;

    // 4. Criar e autenticar Fornecedor 1
    const emailForn = `forn-${timestamp}@teste.com`;
    const resCadForn = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        nome: 'Fornecedor Principal',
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
        nomeComercial: 'Buffet Premium F613',
        descricao: 'Buffet especializado em casamentos',
        municipioId: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        telefone: '11988887777',
        statusAprovacao: 'APROVADO',
      },
    });
    perfilFornId = perfilForn.id;

    await prisma.servico.create({
      data: {
        perfilFornecedorId: perfilFornId,
        categoria: 'BUFFET',
        titulo: 'Buffet Completo 3 Tempos',
        descricao: 'Entradas, prato principal e sobremesa',
        precoBase: 5000,
      },
    });

    // 5. Criar e autenticar Fornecedor 2
    const emailForn2 = `forn2-${timestamp}@teste.com`;
    const resCadForn2 = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        nome: 'Fornecedor Secundário',
        email: emailForn2,
        senha: 'Senha@123456',
        perfil: PerfilUsuario.FORNECEDOR,
        aceiteTermosVersao: '1.0',
      });
    tokenForn2 = resCadForn2.body.accessToken;
    usuarioForn2Id = resCadForn2.body.usuario.id;

    const perfilForn2 = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: usuarioForn2Id,
        nomeComercial: 'Decoração Flores F613',
        descricao: 'Decoração floral contemporânea',
        municipioId: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        telefone: '11977776666',
        statusAprovacao: 'APROVADO',
      },
    });
    perfilForn2Id = perfilForn2.id;

    // 6. Criar evento publicado e contratação para Fornecedor 1
    const dataEventoFutura = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);
    const evento = await prisma.evento.create({
      data: {
        organizadorId: usuarioOrgId,
        nome: 'Casamento F613 Luxo',
        tipoEvento: 'Casamento',
        data: dataEventoFutura,
        semData: false,
        municipioId: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        orcamentoTotal: 50000,
        publicado: true,
        etapaAtual: 5,
        necessidades: [
          { categoria: 'BUFFET', orcamentoPrevisto: 15000 },
          { categoria: 'DECORACAO', orcamentoPrevisto: 10000 },
        ],
      },
    });
    eventoId = evento.id;

    const solicitacao = await prisma.solicitacao.create({
      data: {
        eventoId,
        perfilFornecedorId: perfilFornId,
        mensagem: 'Solicitação de buffet completo',
      },
    });

    const proposta = await prisma.proposta.create({
      data: {
        solicitacaoId: solicitacao.id,
        valor: 10000,
        percentualSinal: 40,
        valorSinal: 4000,
        saldoRestante: 6000,
        descricao: 'Buffet Completo para 200 convidados',
        validaAte: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
      },
    });

    const contratacao = await prisma.contratacao.create({
      data: {
        propostaId: proposta.id,
        eventoId,
        perfilFornecedorId: perfilFornId,
        valor: 10000,
        percentualSinal: 40,
        valorSinal: 4000,
        saldoRestante: 6000,
        status: StatusContratacao.ATIVA,
        sinalPagoEm: new Date(),
      },
    });
    contratacaoId = contratacao.id;

    // Pagamento do sinal (em custódia)
    await prisma.pagamento.create({
      data: {
        contratacaoId,
        tipo: 'SINAL',
        valor: 4000,
        status: StatusPagamento.PAGO,
        modo: ModoPagamento.SIMULADO,
        forma: FormaPagamento.PIX,
        recibo: 'CMB-000101',
      },
    });
  });

  describe('1. Financeiro do Fornecedor', () => {
    it('deve retornar resumo financeiro para o fornecedor logado', async () => {
      const res = await request(app.getHttpServer())
        .get('/fornecedores/financeiro')
        .set('Authorization', `Bearer ${tokenForn}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('recebido');
      expect(res.body).toHaveProperty('aReceber');
      expect(res.body).toHaveProperty('totalContratado');
      expect(res.body).toHaveProperty('proximosRepasses');

      expect(res.body.totalContratado).toBe('10000.00');
      expect(res.body.aReceber).toBe('10000.00');
      expect(res.body.recebido).toBe('0.00');
      expect(Array.isArray(res.body.proximosRepasses)).toBe(true);
      expect(res.body.proximosRepasses.length).toBeGreaterThanOrEqual(1);
    });

    it('deve retornar extrato paginado a partir de pagamentos existentes', async () => {
      const res = await request(app.getHttpServer())
        .get('/fornecedores/financeiro/extrato')
        .set('Authorization', `Bearer ${tokenForn}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('dados');
      expect(res.body).toHaveProperty('total');
      expect(res.body.dados.length).toBeGreaterThanOrEqual(1);

      const item = res.body.dados[0];
      expect(item.valor).toBe('4000.00');
      expect(item.tipo).toBe('SINAL');
      expect(item.eventoNome).toBe('Casamento F613 Luxo');
    });

    it('não permite organizador acessar financeiro do fornecedor (403)', async () => {
      const res = await request(app.getHttpServer())
        .get('/fornecedores/financeiro')
        .set('Authorization', `Bearer ${tokenOrg}`);

      expect(res.status).toBe(403);
    });

    it('retorna 404 para extrato de usuário sem perfil de fornecedor ou outro fornecedor inexistente', async () => {
      const emailSemPerfil = `forn-sem-perfil-${Date.now()}@teste.com`;
      const resSemPerfil = await request(app.getHttpServer())
        .post('/auth/cadastro')
        .send({
          nome: 'Sem Perfil',
          email: emailSemPerfil,
          senha: 'Senha@123456',
          perfil: PerfilUsuario.FORNECEDOR,
        aceiteTermosVersao: '1.0',
      });

      const res = await request(app.getHttpServer())
        .get('/fornecedores/financeiro/extrato')
        .set('Authorization', `Bearer ${resSemPerfil.body.accessToken}`);

      expect(res.status).toBe(404);
      expect(res.body.message).toContain('Perfil de fornecedor não encontrado');
    });
  });

  describe('2. Métricas do Fornecedor', () => {
    it('não deve contar visualização do próprio dono', async () => {
      const res = await request(app.getHttpServer())
        .post(`/fornecedores/${perfilFornId}/visualizacoes`)
        .set('Authorization', `Bearer ${tokenForn}`);

      expect(res.status).toBe(200);
      expect(res.body.ignorado).toBe(true);
      expect(res.body.motivo).toBe('proprio_dono');
    });

    it('deve registrar visualização vinda de um visitante e incrementar contador', async () => {
      const res = await request(app.getHttpServer())
        .post(`/fornecedores/${perfilFornId}/visualizacoes`)
        .set('Authorization', `Bearer ${tokenOrg}`);

      expect(res.status).toBe(200);
      expect(res.body.sucesso).toBe(true);

      const metricas = await request(app.getHttpServer())
        .get('/fornecedores/metricas')
        .set('Authorization', `Bearer ${tokenForn}`);

      expect(metricas.status).toBe(200);
      expect(metricas.body.visualizacoes).toBeGreaterThanOrEqual(1);
      expect(metricas.body).toHaveProperty('taxaResposta');
      expect(metricas.body).toHaveProperty('tempoMedioRespostaMinutos');
      expect(metricas.body).toHaveProperty('seloExcelencia');
    });
  });

  describe('3. Selo Verificado', () => {
    it('deve recusar solicitação de verificação com CNPJ inválido', async () => {
      const res = await request(app.getHttpServer())
        .post('/fornecedores/verificacao')
        .set('Authorization', `Bearer ${tokenForn}`)
        .send({
          cnpj: '11.111.111/1111-11',
          razaoSocial: 'Buffet Premium F613 LTDA',
          telefoneVerificado: '11988887777',
          comprovanteEnderecoDescricao: 'Conta de luz em anexo ref. out/2026',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('CNPJ inválido');
    });

    it('deve recusar solicitação de verificação se tiver menos de 3 fotos com descrição', async () => {
      const res = await request(app.getHttpServer())
        .post('/fornecedores/verificacao')
        .set('Authorization', `Bearer ${tokenForn}`)
        .send({
          cnpj: '00.000.000/0001-91',
          razaoSocial: 'Buffet Premium F613 LTDA',
          telefoneVerificado: '11988887777',
          comprovanteEnderecoDescricao: 'Conta de luz em anexo ref. out/2026',
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('3 fotos');
    });

    it('deve permitir solicitação de verificação com 3 fotos descritas cadastradas', async () => {
      for (let i = 1; i <= 3; i++) {
        await prisma.fotoPortfolio.create({
          data: {
            perfilFornecedorId: perfilFornId,
            arquivo: `foto_${i}.jpg`,
            miniatura: `foto_${i}_thumb.jpg`,
            largura: 800,
            altura: 600,
            descricaoAlt: `Foto acessível número ${i} do buffet`,
            ordem: i,
          },
        });
      }

      const res = await request(app.getHttpServer())
        .post('/fornecedores/verificacao')
        .set('Authorization', `Bearer ${tokenForn}`)
        .send({
          cnpj: '00.000.000/0001-91',
          razaoSocial: 'Buffet Premium F613 LTDA',
          telefoneVerificado: '11988887777',
          comprovanteEnderecoDescricao: 'Conta de luz em anexo ref. out/2026',
        });

      expect([200, 201]).toContain(res.status);
      expect(res.body.status).toBe(StatusVerificacao.PENDENTE);

      const resStatus = await request(app.getHttpServer())
        .get('/fornecedores/verificacao')
        .set('Authorization', `Bearer ${tokenForn}`);

      expect(resStatus.status).toBe(200);
      expect(resStatus.body.verificado).toBe(false);
      expect(resStatus.body.fotosValidas).toBe(3);
    });

    it('não permite não-admin decidir verificação (403)', async () => {
      const verificacao = await prisma.verificacaoFornecedor.upsert({
        where: { perfilFornecedorId: perfilFornId },
        update: {},
        create: {
          perfilFornecedorId: perfilFornId,
          cnpj: '00.000.000/0001-91',
          razaoSocial: 'Buffet Premium F613 LTDA',
          telefoneVerificado: '11988887777',
          comprovanteEnderecoDescricao: 'Conta de luz',
          status: 'PENDENTE',
        },
      });

      const res = await request(app.getHttpServer())
        .post(`/admin/verificacoes/${verificacao.id}/decidir`)
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({ status: 'APROVADO' });

      expect(res.status).toBe(403);
    });

    it('permite admin aprovar verificação ativando o selo na vitrine', async () => {
      const verificacao = await prisma.verificacaoFornecedor.upsert({
        where: { perfilFornecedorId: perfilFornId },
        update: {},
        create: {
          perfilFornecedorId: perfilFornId,
          cnpj: '00.000.000/0001-91',
          razaoSocial: 'Buffet Premium F613 LTDA',
          telefoneVerificado: '11988887777',
          comprovanteEnderecoDescricao: 'Conta de luz',
          status: 'PENDENTE',
        },
      });

      const res = await request(app.getHttpServer())
        .post(`/admin/verificacoes/${verificacao.id}/decidir`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ status: 'APROVADO' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('APROVADO');

      const vitrine = await request(app.getHttpServer())
        .get(`/fornecedores/${perfilFornId}`)
        .set('Authorization', `Bearer ${tokenOrg}`);

      expect(vitrine.status).toBe(200);
      expect(vitrine.body.verificado).toBe(true);
    });
  });

  describe('4. Criar Evento em 5 Etapas & Rascunho', () => {
    let rascunhoId: string;

    it('deve salvar rascunho parcial do evento na etapa 1', async () => {
      const res = await request(app.getHttpServer())
        .post('/eventos/rascunho')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({
          nome: 'Aniversário 30 Anos Rascunho',
          tipoEvento: 'Aniversário',
          semData: true,
          etapaAtual: 1,
        });

      expect([200, 201]).toContain(res.status);
      expect(res.body.publicado).toBe(false);
      expect(res.body.semData).toBe(true);
      expect(res.body.etapaAtual).toBe(1);
      rascunhoId = res.body.id;
    });

    it('deve atualizar o rascunho para a etapa 3', async () => {
      const rascunho = await prisma.evento.create({
        data: {
          organizadorId: usuarioOrgId,
          nome: 'Rascunho Inicial',
          publicado: false,
          etapaAtual: 1,
          semData: true,
        },
      });

      const res = await request(app.getHttpServer())
        .post('/eventos/rascunho')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({
          id: rascunho.id,
          municipioId: 3550308,
          bairro: 'Vila Madalena',
          orcamentoTotal: 25000,
          necessidades: [{ categoria: 'MUSICA_AO_VIVO', orcamentoPrevisto: 5000 }],
          etapaAtual: 3,
        });

      expect(res.status).toBe(200);
      expect(res.body.id).toBe(rascunho.id);
      expect(res.body.etapaAtual).toBe(3);
      expect(res.body.bairro).toBe('Vila Madalena');
    });

    it('não permite outro organizador acessar rascunho de terceiros (404)', async () => {
      const rascunho = await prisma.evento.create({
        data: {
          organizadorId: usuarioOrgId,
          nome: 'Rascunho Privado',
          publicado: false,
          etapaAtual: 1,
          semData: true,
        },
      });

      const res = await request(app.getHttpServer())
        .get(`/eventos/rascunho/${rascunho.id}`)
        .set('Authorization', `Bearer ${tokenOrg2}`);

      expect(res.status).toBe(404);
    });

    it('deve publicar o rascunho concluindo as 5 etapas', async () => {
      const rascunho = await prisma.evento.create({
        data: {
          organizadorId: usuarioOrgId,
          nome: 'Formatura Quase Pronta',
          publicado: false,
          etapaAtual: 4,
          semData: true,
        },
      });

      const res = await request(app.getHttpServer())
        .post(`/eventos/rascunho/${rascunho.id}/publicar`)
        .set('Authorization', `Bearer ${tokenOrg}`);

      expect(res.status).toBe(200);
      expect(res.body.publicado).toBe(true);
      expect(res.body.etapaAtual).toBe(5);

      const listagem = await request(app.getHttpServer())
        .get('/eventos')
        .set('Authorization', `Bearer ${tokenOrg}`);

      expect(listagem.status).toBe(200);
      const achou = listagem.body.dados.some((e: any) => e.id === rascunho.id);
      expect(achou).toBe(true);
    });
  });

  describe('5. Dashboard do Evento', () => {
    it('deve retornar métricas agregadas do evento', async () => {
      const res = await request(app.getHttpServer())
        .get(`/eventos/${eventoId}/dashboard`)
        .set('Authorization', `Bearer ${tokenOrg}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('evento');
      expect(res.body).toHaveProperty('orcamento');
      expect(res.body).toHaveProperty('servicos');
      expect(res.body).toHaveProperty('tarefasUrgentes');
      expect(res.body).toHaveProperty('preReservasAtivas');

      expect(res.body.orcamento.contratado).toBe('10000.00');
      expect(res.body.orcamento.pago).toBe('4000.00');
      expect(res.body.evento.diasRestantes).toBeGreaterThan(0);
    });

    it('não permite organizador sem vínculo acessar dashboard (404)', async () => {
      const res = await request(app.getHttpServer())
        .get(`/eventos/${eventoId}/dashboard`)
        .set('Authorization', `Bearer ${tokenOrg2}`);

      expect(res.status).toBe(404);
    });
  });

  describe('6. Fila Unificada do Admin', () => {
    it('rejeita não-admin com 403', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin/fila')
        .set('Authorization', `Bearer ${tokenOrg}`);

      expect(res.status).toBe(403);
    });

    it('retorna a fila consolidada com priorização para o admin', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin/fila')
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('dados');
      expect(res.body).toHaveProperty('total');
      expect(Array.isArray(res.body.dados)).toBe(true);

      const resAlta = await request(app.getHttpServer())
        .get('/admin/fila?prioridade=ALTA')
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(resAlta.status).toBe(200);
      resAlta.body.dados.forEach((item: any) => {
        expect(item.prioridade).toBe('ALTA');
      });
    });
  });

  describe('7. LGPD (Conta)', () => {
    it('deve exportar apenas os dados pessoais do titular', async () => {
      const res = await request(app.getHttpServer())
        .post('/conta/exportar-dados')
        .set('Authorization', `Bearer ${tokenOrg}`);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('exportadoEm');
      expect(res.body.titular.id).toBe(usuarioOrgId);
      expect(res.body.titular.email).toContain('@teste.com');
      expect(res.body).toHaveProperty('eventos');
      expect(res.body).toHaveProperty('contratacoes');
      expect(res.body).toHaveProperty('favoritos');
    });

    it('deve rejeitar exclusão de conta se a senha estiver incorreta', async () => {
      const res = await request(app.getHttpServer())
        .post('/conta/excluir')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({ senha: 'SenhaErrada123' });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('Senha incorreta');
    });

    it('deve bloquear exclusão de conta se houver contratos ativos', async () => {
      const res = await request(app.getHttpServer())
        .post('/conta/excluir')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({ senha: 'Senha@123456' });

      expect(res.status).toBe(400);
      expect(res.body.message).toContain('contratos ativos');
    });

    it('deve permitir exclusão e anonimização quando o usuário não tiver contratos ativos pendentes', async () => {
      const res = await request(app.getHttpServer())
        .post('/conta/excluir')
        .set('Authorization', `Bearer ${tokenOrg2}`)
        .send({ senha: 'Senha@123456' });

      expect(res.status).toBe(200);
      expect(res.body.sucesso).toBe(true);

      const usuarioBanco = await prisma.usuario.findUniqueOrThrow({
        where: { id: usuarioOrg2Id },
      });
      expect(usuarioBanco.nome).toBe('Usuário Excluído');
      expect(usuarioBanco.email).toContain('anonimizado_');
      expect(usuarioBanco.bloqueadoEm).not.toBeNull();

      const resLogin = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: usuarioBanco.email, senha: 'Senha@123456' });

      expect(resLogin.status).toBe(401);
    });
  });

  describe('8. Ajustes: Favorito na vitrine e comparador decimal string', () => {
    it('deve retornar favorito: true quando o organizador favoritou o fornecedor', async () => {
      await prisma.favorito.create({
        data: {
          organizadorId: usuarioOrgId,
          perfilFornecedorId: perfilFornId,
        },
      });

      const vitrine = await request(app.getHttpServer())
        .get(`/fornecedores/${perfilFornId}`)
        .set('Authorization', `Bearer ${tokenOrg}`);

      expect(vitrine.status).toBe(200);
      expect(vitrine.body.favorito).toBe(true);

      const listagem = await request(app.getHttpServer())
        .get('/fornecedores')
        .set('Authorization', `Bearer ${tokenOrg}`);

      expect(listagem.status).toBe(200);
      const itemForn1 = listagem.body.dados.find((f: any) => f.id === perfilFornId);
      expect(itemForn1?.favorito).toBe(true);

      const itemForn2 = listagem.body.dados.find((f: any) => f.id === perfilForn2Id);
      expect(itemForn2?.favorito).toBe(false);
    });

    it('comparador de propostas retorna valores em dinheiro como string decimal formatada', async () => {
      const solicitacao2 = await prisma.solicitacao.create({
        data: {
          eventoId,
          perfilFornecedorId: perfilForn2Id,
          mensagem: 'Solicitação para comparar',
        },
      });

      const propA = await prisma.proposta.create({
        data: {
          solicitacaoId: solicitacao2.id,
          valor: 8500,
          percentualSinal: 30,
          valorSinal: 2550,
          saldoRestante: 5950,
          descricao: 'Opção Econômica',
          validaAte: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
          status: StatusProposta.ENVIADA,
        },
      });

      const propB = await prisma.proposta.create({
        data: {
          solicitacaoId: solicitacao2.id,
          valor: 12000,
          percentualSinal: 50,
          valorSinal: 6000,
          saldoRestante: 6000,
          descricao: 'Opção Premium',
          validaAte: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
          status: StatusProposta.ENVIADA,
        },
      });

      const res = await request(app.getHttpServer())
        .get(`/eventos/${eventoId}/propostas/comparar`)
        .query({ ids: `${propA.id},${propB.id}` })
        .set('Authorization', `Bearer ${tokenOrg}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBe(2);

      const item = res.body.find((p: any) => p.id === propA.id);
      expect(typeof item.valorTotal).toBe('string');
      expect(item.valorTotal).toBe('8500.00');
      expect(typeof item.valorSinal).toBe('string');
      expect(item.valorSinal).toBe('2550.00');
      expect(typeof item.saldoRestante).toBe('string');
      expect(item.saldoRestante).toBe('5950.00');
    });
  });
});
