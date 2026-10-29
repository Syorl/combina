import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';

describe('Eventos, Fornecedores e Serviços (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let tokenOrganizadorA: string;
  let tokenOrganizadorB: string;
  let tokenFornecedor: string;
  let tokenAdmin: string;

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
    // 1. Criar Organizador A
    const resOrgA = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Organizador A',
      email: 'organizador.a@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
    });
    tokenOrganizadorA = resOrgA.body.accessToken;

    // 2. Criar Organizador B
    const resOrgB = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Organizador B',
      email: 'organizador.b@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
    });
    tokenOrganizadorB = resOrgB.body.accessToken;

    // 3. Criar Fornecedor
    const resForn = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Fornecedor F',
      email: 'fornecedor.f@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'FORNECEDOR',
    });
    tokenFornecedor = resForn.body.accessToken;

    // 4. Criar Admin diretamente no banco e fazer login para obter o JWT
    const senhaHashAdmin = await gerarHashSenha('SenhaAdminForte123!');
    await prisma.usuario.create({
      data: {
        nome: 'Admin Master',
        email: 'admin.master@teste.com',
        senhaHash: senhaHashAdmin,
        perfil: 'ADMIN',
      },
    });

    const resLoginAdmin = await request(app.getHttpServer()).post('/auth/login').send({
      email: 'admin.master@teste.com',
      senha: 'SenhaAdminForte123!',
    });
    tokenAdmin = resLoginAdmin.body.accessToken;
  });

  describe('Fluxo de Eventos e isolamento entre Organizadores', () => {
    it('Organizador A cria evento e Organizador B não consegue ver nem editar (retorna 404)', async () => {
      const dataFutura = new Date(Date.now() + 86400000 * 30).toISOString();

      // Organizador A cria um evento
      const resCriacao = await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrganizadorA}`)
        .send({
          nome: 'Casamento Privado A',
          descricao: 'Evento exclusivo',
          data: dataFutura,
          cidade: 'Campinas',
          uf: 'SP',
          convidadosEstimados: 200,
        })
        .expect(201);

      const eventoId = resCriacao.body.id;
      expect(eventoId).toBeDefined();

      // Organizador A consegue visualizar seu próprio evento
      await request(app.getHttpServer())
        .get(`/eventos/${eventoId}`)
        .set('Authorization', `Bearer ${tokenOrganizadorA}`)
        .expect(200);

      // Organizador B tenta ver o evento de A -> deve responder 404
      await request(app.getHttpServer())
        .get(`/eventos/${eventoId}`)
        .set('Authorization', `Bearer ${tokenOrganizadorB}`)
        .expect(404);

      // Organizador B tenta editar o evento de A -> deve responder 404
      await request(app.getHttpServer())
        .patch(`/eventos/${eventoId}`)
        .set('Authorization', `Bearer ${tokenOrganizadorB}`)
        .send({ nome: 'Nome Alterado por B' })
        .expect(404);

      // Organizador B tenta cancelar o evento de A -> deve responder 404
      await request(app.getHttpServer())
        .post(`/eventos/${eventoId}/cancelar`)
        .set('Authorization', `Bearer ${tokenOrganizadorB}`)
        .expect(404);
    });

    it('deve impedir edição de evento cancelado', async () => {
      const dataFutura = new Date(Date.now() + 86400000 * 15).toISOString();

      const resCriacao = await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrganizadorA}`)
        .send({
          nome: 'Evento Para Cancelar',
          data: dataFutura,
          cidade: 'Santos',
          uf: 'SP',
        })
        .expect(201);

      const eventoId = resCriacao.body.id;

      // Cancela o evento
      await request(app.getHttpServer())
        .post(`/eventos/${eventoId}/cancelar`)
        .set('Authorization', `Bearer ${tokenOrganizadorA}`)
        .expect(200);

      // Tenta editar o evento cancelado -> deve retornar 400
      const resEdicao = await request(app.getHttpServer())
        .patch(`/eventos/${eventoId}`)
        .set('Authorization', `Bearer ${tokenOrganizadorA}`)
        .send({ nome: 'Tentando Mudar Nome de Evento Cancelado' })
        .expect(400);

      expect(resEdicao.body.message).toContain('cancelado');
    });

    it('deve rejeitar criação de evento com data no passado', async () => {
      const dataPassada = new Date(Date.now() - 86400000).toISOString();

      await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrganizadorA}`)
        .send({
          nome: 'Evento no Passado',
          data: dataPassada,
          cidade: 'São Paulo',
          uf: 'SP',
        })
        .expect(400);
    });
  });

  describe('Fluxo do Fornecedor e Marketplace', () => {
    it('Fornecedor PENDENTE não aparece no marketplace e aparece depois que o admin aprova', async () => {
      // 1. Fornecedor cria seu perfil
      const resPerfil = await request(app.getHttpServer())
        .put('/fornecedores/meu-perfil')
        .set('Authorization', `Bearer ${tokenFornecedor}`)
        .send({
          nomeComercial: 'Buffet Estrela Dourada',
          descricao: 'Alta gastronomia para casamentos',
          cidade: 'Ribeirão Preto',
          uf: 'SP',
          telefone: '16999998888',
        })
        .expect(200);

      const perfilId = resPerfil.body.id;
      expect(resPerfil.body.statusAprovacao).toBe('PENDENTE');

      // 2. Fornecedor cria um serviço
      await request(app.getHttpServer())
        .post('/servicos')
        .set('Authorization', `Bearer ${tokenFornecedor}`)
        .send({
          categoria: 'BUFFET',
          titulo: 'Menu Degustação Ouro',
          descricao: 'Cardápio em 4 etapas',
          precoBase: 180.5,
        })
        .expect(201);

      // 3. Qualquer usuário consulta o marketplace: fornecedor PENDENTE NÃO deve aparecer
      const resMarketplacePendente = await request(app.getHttpServer())
        .get('/fornecedores')
        .set('Authorization', `Bearer ${tokenOrganizadorA}`)
        .expect(200);

      expect(resMarketplacePendente.body.dados).toHaveLength(0);

      // Consulta direta por ID no marketplace de fornecedor pendente deve retornar 404
      await request(app.getHttpServer())
        .get(`/fornecedores/${perfilId}`)
        .set('Authorization', `Bearer ${tokenOrganizadorA}`)
        .expect(404);

      // 4. Admin aprova o fornecedor
      await request(app.getHttpServer())
        .post(`/admin/fornecedores/${perfilId}/aprovar`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      // 5. Agora o fornecedor DEVE aparecer no marketplace
      const resMarketplaceAprovado = await request(app.getHttpServer())
        .get('/fornecedores')
        .set('Authorization', `Bearer ${tokenOrganizadorA}`)
        .expect(200);

      expect(resMarketplaceAprovado.body.dados).toHaveLength(1);
      expect(resMarketplaceAprovado.body.dados[0].id).toBe(perfilId);
      expect(resMarketplaceAprovado.body.dados[0].nomeComercial).toBe('Buffet Estrela Dourada');
      expect(resMarketplaceAprovado.body.dados[0].servicos).toHaveLength(1);

      // 6. Consulta detalhada no marketplace (/fornecedores/:id) NÃO expõe dados sensíveis
      const resDetalhes = await request(app.getHttpServer())
        .get(`/fornecedores/${perfilId}`)
        .set('Authorization', `Bearer ${tokenOrganizadorA}`)
        .expect(200);

      expect(resDetalhes.body.id).toBe(perfilId);
      expect(resDetalhes.body.nomeComercial).toBe('Buffet Estrela Dourada');
      // Verificação de segurança: nunca expor e-mail, telefone nem usuarioId
      expect(resDetalhes.body).not.toHaveProperty('telefone');
      expect(resDetalhes.body).not.toHaveProperty('usuarioId');
      expect(resDetalhes.body).not.toHaveProperty('email');
      expect(resDetalhes.body).not.toHaveProperty('statusAprovacao');
      expect(resDetalhes.body).not.toHaveProperty('motivoStatus');
    });

    it('ao desativar um serviço (DELETE /servicos/:id), ele sai do marketplace', async () => {
      // Cria perfil e aprova
      const resPerfil = await request(app.getHttpServer())
        .put('/fornecedores/meu-perfil')
        .set('Authorization', `Bearer ${tokenFornecedor}`)
        .send({
          nomeComercial: 'Decorações Encanto',
          descricao: 'Arranjos florais',
          cidade: 'Campinas',
          uf: 'SP',
        })
        .expect(200);

      const perfilId = resPerfil.body.id;

      await request(app.getHttpServer())
        .post(`/admin/fornecedores/${perfilId}/aprovar`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      // Cria serviço
      const resServico = await request(app.getHttpServer())
        .post('/servicos')
        .set('Authorization', `Bearer ${tokenFornecedor}`)
        .send({
          categoria: 'DECORACAO',
          titulo: 'Decoração Rústica',
          descricao: 'Mobiliário e flores',
          precoBase: 3000,
        })
        .expect(201);

      const servicoId = resServico.body.id;

      // Verifica serviço presente no marketplace
      const resAntes = await request(app.getHttpServer())
        .get(`/fornecedores/${perfilId}`)
        .set('Authorization', `Bearer ${tokenOrganizadorA}`)
        .expect(200);
      expect(resAntes.body.servicos).toHaveLength(1);

      // Desativa o serviço (DELETE)
      await request(app.getHttpServer())
        .delete(`/servicos/${servicoId}`)
        .set('Authorization', `Bearer ${tokenFornecedor}`)
        .expect(200);

      // Verifica que o serviço desativado não aparece mais no marketplace
      const resDepois = await request(app.getHttpServer())
        .get(`/fornecedores/${perfilId}`)
        .set('Authorization', `Bearer ${tokenOrganizadorA}`)
        .expect(200);
      expect(resDepois.body.servicos).toHaveLength(0);
    });
  });

  describe('Controle de Acesso às rotas de Admin', () => {
    it('Organizador e Fornecedor recebem 403 nas rotas de admin', async () => {
      // Organizador tentando listar fornecedores no admin
      await request(app.getHttpServer())
        .get('/admin/fornecedores')
        .set('Authorization', `Bearer ${tokenOrganizadorA}`)
        .expect(403);

      // Fornecedor tentando listar fornecedores no admin
      await request(app.getHttpServer())
        .get('/admin/fornecedores')
        .set('Authorization', `Bearer ${tokenFornecedor}`)
        .expect(403);

      // Admin acessa com sucesso
      await request(app.getHttpServer())
        .get('/admin/fornecedores')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);
    });
  });

  describe('Rejeição de campos extras nos corpos de requisição (ValidationPipe)', () => {
    it('deve rejeitar com 400 se enviar organizadorId ou status no cadastro de evento', async () => {
      const dataFutura = new Date(Date.now() + 86400000 * 20).toISOString();

      await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrganizadorA}`)
        .send({
          nome: 'Evento Invadido',
          data: dataFutura,
          cidade: 'São Paulo',
          uf: 'SP',
          organizadorId: 'uuid-forjado',
        })
        .expect(400);

      await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrganizadorA}`)
        .send({
          nome: 'Evento Invadido',
          data: dataFutura,
          cidade: 'São Paulo',
          uf: 'SP',
          status: 'CANCELADO',
        })
        .expect(400);
    });

    it('deve rejeitar com 400 se enviar statusAprovacao ao atualizar perfil de fornecedor', async () => {
      await request(app.getHttpServer())
        .put('/fornecedores/meu-perfil')
        .set('Authorization', `Bearer ${tokenFornecedor}`)
        .send({
          nomeComercial: 'Fornecedor Esperto',
          descricao: 'Tentando autoaprovação',
          cidade: 'São Paulo',
          uf: 'SP',
          statusAprovacao: 'APROVADO',
        })
        .expect(400);
    });

    it('deve rejeitar com 400 se enviar perfilFornecedorId ao criar serviço', async () => {
      await request(app.getHttpServer())
        .post('/servicos')
        .set('Authorization', `Bearer ${tokenFornecedor}`)
        .send({
          categoria: 'BUFFET',
          titulo: 'Buffet Forjado',
          descricao: 'Tentando vincular a outro perfil',
          perfilFornecedorId: 'uuid-alheio',
        })
        .expect(400);
    });
  });
});
