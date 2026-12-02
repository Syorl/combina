import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';
import {
  AcaoAuditoria,
  CategoriaAgora,
  ModoPedidoAgora,
  StatusAprovacaoFornecedor,
  StatusPedidoAgora,
  TipoNotificacao,
} from '../../src/generated/prisma/client';

describe('Admin Combina Agora (Integração HTTP)', () => {
  jest.setTimeout(60000);

  let app: INestApplication;
  let prisma: PrismaService;

  let tokenAdmin: string;
  let usuarioAdminId: string;

  let tokenOrg: string;
  let usuarioOrgId: string;

  let tokenForn: string;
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
    const sufixo = Math.random().toString(36).substring(2, 8);

    // 1. Cadastra Admin
    const emailAdmin = `admin_agora_${sufixo}@teste.combina.dev`;
    const senhaHashAdmin = await gerarHashSenha('SenhaAdminForte123!');
    const adminUser = await prisma.usuario.create({
      data: {
        nome: 'Admin Agora Teste',
        email: emailAdmin,
        senhaHash: senhaHashAdmin,
        perfil: 'ADMIN',
      },
    });
    usuarioAdminId = adminUser.id;

    const resLoginAdmin = await request(app.getHttpServer()).post('/auth/login').send({
      email: emailAdmin,
      senha: 'SenhaAdminForte123!',
    });
    tokenAdmin = resLoginAdmin.body.accessToken;

    // 2. Cadastra Organizador
    const resOrg = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Carla Organizadora',
      email: `carla_${sufixo}@teste.combina.dev`,
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
      aceiteTermosVersao: '1.0',
    });
    tokenOrg = resOrg.body.accessToken;
    usuarioOrgId = resOrg.body.usuario.id;

    // 3. Cadastra Fornecedor
    const resForn = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Beto Buffet',
      email: `beto_${sufixo}@teste.combina.dev`,
      senha: 'SenhaSegura123!',
      perfil: 'FORNECEDOR',
      aceiteTermosVersao: '1.0',
    });
    tokenForn = resForn.body.accessToken;
    usuarioFornId = resForn.body.usuario.id;

    const perfilForn = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: usuarioFornId,
        nomeComercial: `Beto Eventos ${sufixo}`,
        descricao: 'Buffet e bebidas express',
        cidade: 'São Paulo',
        uf: 'SP',
        municipioId: 3550308,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      },
    });
    perfilFornId = perfilForn.id;
  });

  describe('Controle de Acesso (Segurança)', () => {
    it('deve rejeitar acesso com 401 sem autenticação', async () => {
      await request(app.getHttpServer()).get('/admin/agora/ao-vivo').expect(401);
      await request(app.getHttpServer()).get('/admin/agora/metricas').expect(401);
      await request(app.getHttpServer()).get('/admin/agora/qualidade').expect(401);
    });

    it('deve rejeitar acesso com 403 para organizador ou fornecedor', async () => {
      await request(app.getHttpServer())
        .get('/admin/agora/ao-vivo')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(403);

      await request(app.getHttpServer())
        .get('/admin/agora/ao-vivo')
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(403);
    });
  });

  describe('GET /admin/agora/ao-vivo', () => {
    it('deve retornar métricas ao vivo, fornecedores abertos e pedidos com alerta de 5 minutos', async () => {
      // Abre disponibilidade
      await prisma.disponibilidadeAgora.create({
        data: {
          perfilFornecedorId: perfilFornId,
          aberto: true,
          abertoAte: new Date(Date.now() + 3600000),
          capacidadePedidosSimultaneos: 5,
        },
      });

      // Cria pedido criado há 6 minutos aguardando confirmação (deve ter alertaAtraso = true)
      const dataCriacaoAntiga = new Date(Date.now() - 6 * 60 * 1000);
      await prisma.pedidoAgora.create({
        data: {
          clienteId: usuarioOrgId,
          perfilFornecedorId: perfilFornId,
          modo: ModoPedidoAgora.ENTREGA,
          status: StatusPedidoAgora.AGUARDANDO,
          subtotal: 150.0,
          total: 150.0,
          endereco: 'Av Paulista, 1000 - Bela Vista',
          criadoEm: dataCriacaoAntiga,
        },
      });

      const res = await request(app.getHttpServer())
        .get('/admin/agora/ao-vivo')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(res.body).toHaveProperty('fornecedoresAbertos');
      expect(res.body).toHaveProperty('pedidosHoje');
      expect(res.body).toHaveProperty('chamadosEmAndamento');

      expect(res.body.fornecedoresAbertos.length).toBeGreaterThanOrEqual(1);
      expect(res.body.pedidosHoje.total).toBeGreaterThanOrEqual(1);

      const pedidoAlerta = res.body.pedidosHoje.recentes.find((p: any) => p.clienteNome === 'Carla Organizadora');
      expect(pedidoAlerta).toBeDefined();
      expect(pedidoAlerta.alertaAtraso).toBe(true);
      expect(pedidoAlerta.minutosAguardando).toBeGreaterThanOrEqual(5);
    });
  });

  describe('GET /admin/agora/metricas', () => {
    it('deve retornar distribuição de pedidos por hora, taxas e mapa de calor de bairros', async () => {
      await prisma.pedidoAgora.create({
        data: {
          clienteId: usuarioOrgId,
          perfilFornecedorId: perfilFornId,
          modo: ModoPedidoAgora.ENTREGA,
          status: StatusPedidoAgora.CONCLUIDO,
          subtotal: 250.0,
          total: 250.0,
          endereco: 'Rua Augusta, 500 - Consolação',
          criadoEm: new Date(),
        },
      });

      const res = await request(app.getHttpServer())
        .get('/admin/agora/metricas')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(res.body).toHaveProperty('pedidosPorHora');
      expect(res.body.pedidosPorHora).toHaveLength(24);
      expect(res.body).toHaveProperty('tempoMedioAceiteMin');
      expect(res.body).toHaveProperty('taxaRecusaPct');
      expect(res.body).toHaveProperty('taxaExpiracaoPct');
      expect(res.body).toHaveProperty('taxaCancelamentoEmCimaDaHoraPct');
      expect(res.body).toHaveProperty('mapaCalorBairros');
      expect(Array.isArray(res.body.mapaCalorBairros)).toBe(true);
    });
  });

  describe('GET /admin/agora/qualidade', () => {
    it('deve retornar fornecedoresAtencao, avaliacoesItensDenunciadas e ofertasAtivas', async () => {
      const pedido = await prisma.pedidoAgora.create({
        data: {
          clienteId: usuarioOrgId,
          perfilFornecedorId: perfilFornId,
          modo: ModoPedidoAgora.ENTREGA,
          status: StatusPedidoAgora.RECUSADO,
          subtotal: 90.0,
          total: 90.0,
          endereco: 'Rua Augusta, 200',
        },
      });

      const itemAgora = await prisma.itemAgora.create({
        data: {
          perfilFornecedorId: perfilFornId,
          categoria: CategoriaAgora.COMIDA,
          nome: 'Combo Salgados',
          preco: 90.0,
        },
      });

      await prisma.avaliacaoItem.create({
        data: {
          itemAgoraId: itemAgora.id,
          pedidoAgoraId: pedido.id,
          autorId: usuarioOrgId,
          nota: 1,
          comentario: 'Chegou atrasado',
        },
      });

      await prisma.ofertaAgora.create({
        data: {
          perfilFornecedorId: perfilFornId,
          titulo: 'Oferta Relâmpago Teste',
          descricao: 'Desconto válido hoje',
          precoPromocional: 65.0,
          descontoPercentual: 25,
          validaAte: new Date(Date.now() + 3600000),
          ativa: true,
        },
      });

      const res = await request(app.getHttpServer())
        .get('/admin/agora/qualidade')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(Array.isArray(res.body.fornecedoresAtencao)).toBe(true);
      expect(Array.isArray(res.body.avaliacoesItensDenunciadas)).toBe(true);
      expect(Array.isArray(res.body.ofertasAtivas)).toBe(true);
      expect(res.body.fornecedoresAtencao.some((f: any) => f.id === perfilFornId)).toBe(true);
      expect(res.body.avaliacoesItensDenunciadas.some((a: any) => a.itemNome === 'Combo Salgados')).toBe(true);
      expect(res.body.ofertasAtivas.some((o: any) => o.titulo === 'Oferta Relâmpago Teste')).toBe(true);
    });
  });

  describe('Moderação e Auditoria', () => {
    it('POST /admin/agora/fornecedores/:id/pausar deve fechar disponibilidade, notificar e registrar auditoria', async () => {
      await prisma.disponibilidadeAgora.create({
        data: {
          perfilFornecedorId: perfilFornId,
          aberto: true,
          abertoAte: new Date(Date.now() + 3600000),
          capacidadePedidosSimultaneos: 5,
        },
      });

      const res = await request(app.getHttpServer())
        .post(`/admin/agora/fornecedores/${perfilFornId}/pausar`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ motivo: 'Atraso reincidente em pedidos imediatos' })
        .expect(200);

      expect(res.body).toHaveProperty('mensagem');

      // Verifica status da disponibilidade
      const disp = await prisma.disponibilidadeAgora.findUnique({
        where: { perfilFornecedorId: perfilFornId },
      });
      expect(disp?.aberto).toBe(false);

      // Verifica notificação criada
      const notif = await prisma.notificacao.findFirst({
        where: { usuarioId: usuarioFornId, tipo: TipoNotificacao.MODERACAO_ADVERTENCIA },
      });
      expect(notif).toBeDefined();
      expect(notif?.mensagem).toContain('Atraso reincidente');

      // Verifica auditoria gravada
      const auditoria = await prisma.registroAuditoria.findFirst({
        where: {
          acao: AcaoAuditoria.ADMIN_AGORA_FORNECEDOR_PAUSADO,
          atorId: usuarioAdminId,
        },
      });
      expect(auditoria).toBeDefined();
    });

    it('POST /admin/agora/fornecedores/:id/advertir deve notificar e registrar auditoria', async () => {
      const res = await request(app.getHttpServer())
        .post(`/admin/agora/fornecedores/${perfilFornId}/advertir`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ motivo: 'Tempo de entrega fora do contratado' })
        .expect(200);

      expect(res.body).toHaveProperty('mensagem');

      const auditoria = await prisma.registroAuditoria.findFirst({
        where: {
          acao: AcaoAuditoria.ADMIN_AGORA_FORNECEDOR_ADVERTIDO,
          atorId: usuarioAdminId,
        },
      });
      expect(auditoria).toBeDefined();
    });

    it('POST /admin/agora/ofertas/:id/encerrar deve inativar oferta relâmpago e auditar', async () => {
      const oferta = await prisma.ofertaAgora.create({
        data: {
          perfilFornecedorId: perfilFornId,
          titulo: 'Combo Teste',
          descricao: 'Descrição do combo',
          precoPromocional: 70.0,
          descontoPercentual: 30,
          validaAte: new Date(Date.now() + 3600000),
          ativa: true,
        },
      });

      const res = await request(app.getHttpServer())
        .post(`/admin/agora/ofertas/${oferta.id}/encerrar`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ motivo: 'Preço promocional incompatível' })
        .expect(200);

      expect(res.body).toHaveProperty('mensagem');

      const ofertaAtualizada = await prisma.ofertaAgora.findUnique({
        where: { id: oferta.id },
      });
      expect(ofertaAtualizada?.ativa).toBe(false);

      const auditoria = await prisma.registroAuditoria.findFirst({
        where: {
          acao: AcaoAuditoria.ADMIN_AGORA_OFERTA_ENCERRADA,
          atorId: usuarioAdminId,
        },
      });
      expect(auditoria).toBeDefined();
    });

    it('POST /admin/agora/avaliacoes/:id/ocultar deve registrar ocultação e auditar', async () => {
      // Cria um pedido para associar à avaliação de item
      const pedido = await prisma.pedidoAgora.create({
        data: {
          clienteId: usuarioOrgId,
          perfilFornecedorId: perfilFornId,
          modo: ModoPedidoAgora.ENTREGA,
          status: StatusPedidoAgora.CONCLUIDO,
          subtotal: 100.0,
          total: 100.0,
          endereco: 'Rua Bela Cintra, 123',
        },
      });

      const itemAgora = await prisma.itemAgora.create({
        data: {
          perfilFornecedorId: perfilFornId,
          categoria: CategoriaAgora.COMIDA,
          nome: 'Mini Quiches Variados',
          preco: 50.0,
        },
      });

      const avaliacaoItem = await prisma.avaliacaoItem.create({
        data: {
          itemAgoraId: itemAgora.id,
          pedidoAgoraId: pedido.id,
          autorId: usuarioOrgId,
          nota: 1,
          comentario: 'Comentário denunciado com linguagem imprópria',
        },
      });

      const res = await request(app.getHttpServer())
        .post(`/admin/agora/avaliacoes/${avaliacaoItem.id}/ocultar`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ motivo: 'Violação de termos de uso' })
        .expect(200);

      expect(res.body).toHaveProperty('mensagem');

      const avaliacaoItemAtualizada = await prisma.avaliacaoItem.findUnique({
        where: { id: avaliacaoItem.id },
      });
      expect(avaliacaoItemAtualizada?.ocultadaEm).not.toBeNull();

      const auditoria = await prisma.registroAuditoria.findFirst({
        where: {
          acao: AcaoAuditoria.ADMIN_AGORA_AVALIACAO_OCULTADA,
          atorId: usuarioAdminId,
        },
      });
      expect(auditoria).toBeDefined();
    });
  });

  describe('GET /admin/agora/exportar', () => {
    it('deve retornar arquivo CSV de pedidos e registrar auditoria', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin/agora/exportar?tipo=pedidos')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(res.headers['content-type']).toContain('text/csv');
      expect(res.text).toContain('ID,CODIGO,CLIENTE');

      const auditoria = await prisma.registroAuditoria.findFirst({
        where: {
          acao: AcaoAuditoria.ADMIN_AGORA_EXPORTACAO_CSV,
          atorId: usuarioAdminId,
        },
      });
      expect(auditoria).toBeDefined();
    });
  });
});
