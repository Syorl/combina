import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import {
  FonteBairro,
  ModoPedidoAgora,
  PerfilUsuario,
  Prisma,
  StatusAprovacaoFornecedor,
  StatusChamadoAgora,
  StatusPedidoAgora,
  TipoItemAgora,
  CategoriaAgora,
} from '../../src/generated/prisma/client';
import { ModoDemoService } from '../../src/modules/agora/service/modo-demo.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';

describe('Combina Agora Extras — Ofertas no Raio e Modo Demo (Integração)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let modoDemoService: ModoDemoService;

  let tokenOrg: string;
  let usuarioOrgId: string;

  let tokenFornPerto: string;
  let usuarioFornPertoId: string;
  let perfilFornPertoId: string;

  let tokenFornLonge: string;
  let usuarioFornLongeId: string;
  let perfilFornLongeId: string;

  let bairroPinheirosId: string;
  let bairroSantanaId: string;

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
    modoDemoService = app.get(ModoDemoService);
    // Ativa para testes
    modoDemoService.ativarParaTeste(true);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  beforeEach(async () => {
    const timestamp = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
    const senhaHash = await gerarHashSenha('Senha@123456');

    // 1. Cria bairros com coordenadas reais de SP
    const bairroPinheiros = await prisma.bairro.upsert({
      where: {
        municipioId_nomeBusca: {
          municipioId: 3550308,
          nomeBusca: `pinheiros-${timestamp}`,
        },
      },
      update: {},
      create: {
        municipioId: 3550308,
        nome: `Pinheiros ${timestamp}`,
        nomeBusca: `pinheiros-${timestamp}`,
        latitude: new Prisma.Decimal(-23.5615),
        longitude: new Prisma.Decimal(-46.6908),
        fonte: FonteBairro.NOMINATIM,
      },
    });
    bairroPinheirosId = bairroPinheiros.id;

    const bairroSantana = await prisma.bairro.upsert({
      where: {
        municipioId_nomeBusca: {
          municipioId: 3550308,
          nomeBusca: `santana-${timestamp}`,
        },
      },
      update: {},
      create: {
        municipioId: 3550308,
        nome: `Santana ${timestamp}`,
        nomeBusca: `santana-${timestamp}`,
        latitude: new Prisma.Decimal(-23.5042),
        longitude: new Prisma.Decimal(-46.6265),
        fonte: FonteBairro.NOMINATIM,
      },
    });
    bairroSantanaId = bairroSantana.id;

    // 2. Cliente Organizador
    const emailOrg = `org-agora-${timestamp}@teste.com`;
    const resCadOrg = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        nome: 'Cliente Organizador Agora',
        email: emailOrg,
        senha: 'Senha@123456',
        perfil: PerfilUsuario.ORGANIZADOR,
        aceiteTermosVersao: '1.0',
      });
    tokenOrg = resCadOrg.body.accessToken;
    usuarioOrgId = resCadOrg.body.usuario.id;

    // 3. Fornecedor Perto (Pinheiros, demo=true)
    const emailFornPerto = `forn-perto-${timestamp}@teste.com`;
    const resCadPerto = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        nome: 'Fornecedor Perto Pizza',
        email: emailFornPerto,
        senha: 'Senha@123456',
        perfil: PerfilUsuario.FORNECEDOR,
        aceiteTermosVersao: '1.0',
      });
    tokenFornPerto = resCadPerto.body.accessToken;
    usuarioFornPertoId = resCadPerto.body.usuario.id;

    const perfilPerto = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: usuarioFornPertoId,
        nomeComercial: 'Pizzaria Napolitana Pinheiros',
        descricao: 'Pizzas artesanais de forno a lenha',
        municipioId: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        bairroId: bairroPinheirosId,
        raioAtendimentoKm: 5,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        demo: true,
      },
    });
    perfilFornPertoId = perfilPerto.id;

    // Abre disponibilidade perto
    const abertoAte = new Date(Date.now() + 4 * 3600 * 1000);
    await prisma.disponibilidadeAgora.create({
      data: {
        perfilFornecedorId: perfilFornPertoId,
        aberto: true,
        abertoAte,
        raioKm: 5, // 5km de raio de atendimento
        capacidadePedidosSimultaneos: 5,
        entrega: true,
        retirada: true,
        taxaEntrega: new Prisma.Decimal(8.0),
        pedidoMinimo: new Prisma.Decimal(30.0),
      },
    });

    // 4. Fornecedor Longe (Santana, demo=false)
    const emailFornLonge = `forn-longe-${timestamp}@teste.com`;
    const resCadLonge = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        nome: 'Fornecedor Longe Som',
        email: emailFornLonge,
        senha: 'Senha@123456',
        perfil: PerfilUsuario.FORNECEDOR,
        aceiteTermosVersao: '1.0',
      });
    tokenFornLonge = resCadLonge.body.accessToken;
    usuarioFornLongeId = resCadLonge.body.usuario.id;

    const perfilLonge = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: usuarioFornLongeId,
        nomeComercial: 'Locação Som Santana',
        descricao: 'Som e iluminação profissional',
        municipioId: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        bairroId: bairroSantanaId,
        raioAtendimentoKm: 5, // 5km de raio (Pinheiros fica a ~9.1km de distância)
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        demo: false,
      },
    });
    perfilFornLongeId = perfilLonge.id;

    // Abre disponibilidade longe
    await prisma.disponibilidadeAgora.create({
      data: {
        perfilFornecedorId: perfilFornLongeId,
        aberto: true,
        abertoAte,
        raioKm: 5,
        capacidadePedidosSimultaneos: 5,
        entrega: true,
        retirada: true,
        taxaEntrega: new Prisma.Decimal(20.0),
        pedidoMinimo: new Prisma.Decimal(80.0),
      },
    });
  });

  describe('Ofertas Relâmpago e Filtro no Raio', () => {
    it('deve criar oferta, limitar a 3 ativas e validar duração (15 min a 4 h)', async () => {
      // 1. Tenta criar oferta com menos de 15 minutos -> 400
      const resInvalida = await request(app.getHttpServer())
        .post('/agora/fornecedor/ofertas')
        .set('Authorization', `Bearer ${tokenFornPerto}`)
        .send({
          titulo: 'Oferta Curta Demais',
          descricao: 'Menos de 15 min não pode',
          duracaoMinutos: 10,
          precoPromocional: 40,
        });
      expect(resInvalida.status).toBe(400);

      // 2. Cria 3 ofertas válidas
      for (let i = 1; i <= 3; i++) {
        const resOk = await request(app.getHttpServer())
          .post('/agora/fornecedor/ofertas')
          .set('Authorization', `Bearer ${tokenFornPerto}`)
          .send({
            titulo: `Oferta Válida ${i}`,
            descricao: `Descrição da oferta relâmpago ${i}`,
            duracaoMinutos: 60,
            descontoPercentual: 10 * i,
          });
        expect(resOk.status).toBe(201);
        expect(resOk.body.id).toBeDefined();
      }

      // 3. Tenta criar a 4ª oferta ativa -> 400
      const resQuarta = await request(app.getHttpServer())
        .post('/agora/fornecedor/ofertas')
        .set('Authorization', `Bearer ${tokenFornPerto}`)
        .send({
          titulo: 'Quarta Oferta Excedente',
          descricao: 'Deve ser barrada pelo limite de 3 ativas',
          duracaoMinutos: 60,
          precoPromocional: 35,
        });
      expect(resQuarta.status).toBe(400);
      expect(resQuarta.body.message).toContain('Limite máximo de 3 ofertas');
    });

    it('deve remover oferta com proteção contra IDOR', async () => {
      // Fornecedor Perto cria oferta
      const resCriacao = await request(app.getHttpServer())
        .post('/agora/fornecedor/ofertas')
        .set('Authorization', `Bearer ${tokenFornPerto}`)
        .send({
          titulo: 'Pizza Quentinha Relâmpago',
          descricao: 'Válida por 1 hora',
          duracaoMinutos: 60,
          precoPromocional: 39.9,
        });
      expect(resCriacao.status).toBe(201);
      const ofertaId = resCriacao.body.id;

      // Fornecedor Longe tenta remover oferta do Fornecedor Perto -> 403 Forbidden
      const resIdor = await request(app.getHttpServer())
        .delete(`/agora/fornecedor/ofertas/${ofertaId}`)
        .set('Authorization', `Bearer ${tokenFornLonge}`);
      expect(resIdor.status).toBe(403);

      // Dono legítimo remove -> 200 OK
      const resRemocao = await request(app.getHttpServer())
        .delete(`/agora/fornecedor/ofertas/${ofertaId}`)
        .set('Authorization', `Bearer ${tokenFornPerto}`);
      expect(resRemocao.status).toBe(200);
    });

    it('GET /agora/ofertas deve retornar apenas as ofertas que cobrem o raio do cliente', async () => {
      // 1. Cria oferta no fornecedor perto (Pinheiros, raio 5km)
      await request(app.getHttpServer())
        .post('/agora/fornecedor/ofertas')
        .set('Authorization', `Bearer ${tokenFornPerto}`)
        .send({
          titulo: 'Pizza Especial Pinheiros',
          descricao: 'Perto do cliente',
          duracaoMinutos: 120,
          precoPromocional: 45,
        });

      // 2. Cria oferta no fornecedor longe (Santana, raio 5km)
      await request(app.getHttpServer())
        .post('/agora/fornecedor/ofertas')
        .set('Authorization', `Bearer ${tokenFornLonge}`)
        .send({
          titulo: 'Caixa de Som Santana',
          descricao: 'Longe do cliente em Pinheiros',
          duracaoMinutos: 120,
          precoPromocional: 120,
        });

      // 3. Cliente em Pinheiros busca ofertas relâmpago no seu raio
      const resOfertas = await request(app.getHttpServer())
        .get(`/agora/ofertas?bairroId=${bairroPinheirosId}`)
        .set('Authorization', `Bearer ${tokenOrg}`);

      expect(resOfertas.status).toBe(200);
      expect(Array.isArray(resOfertas.body)).toBe(true);

      const titulos = resOfertas.body.map((o: any) => o.titulo);
      // Deve conter a oferta de Pinheiros
      expect(titulos).toContain('Pizza Especial Pinheiros');
      // NÃO deve conter a oferta de Santana (distância > 5km)
      expect(titulos).not.toContain('Caixa de Som Santana');

      // Verifica que a distância foi calculada
      const ofertaPerto = resOfertas.body.find((o: any) => o.titulo === 'Pizza Especial Pinheiros');
      expect(ofertaPerto.fornecedor.distanciaKm).toBeCloseTo(0, 1);
    });
  });

  describe('Modo Demo com Relógio Falso', () => {
    it('fornecedor com demo=true aceita pedido sozinho em 3 a 8s e avança status a cada ~10s', async () => {
      const agoraBase = new Date();

      // Cria pedido no fornecedor demo (perto)
      const pedidoDemo = await prisma.pedidoAgora.create({
        data: {
          clienteId: usuarioOrgId,
          perfilFornecedorId: perfilFornPertoId,
          modo: ModoPedidoAgora.ENTREGA,
          status: StatusPedidoAgora.AGUARDANDO,
          subtotal: new Prisma.Decimal(50),
          taxaEntrega: new Prisma.Decimal(8),
          total: new Prisma.Decimal(58),
          criadoEm: agoraBase,
          historico: {
            create: {
              statusNovo: StatusPedidoAgora.AGUARDANDO,
              autorDescricao: 'CLIENTE',
              criadoEm: agoraBase,
            },
          },
        },
      });

      // Cria pedido no fornecedor não-demo (longe)
      const pedidoNaoDemo = await prisma.pedidoAgora.create({
        data: {
          clienteId: usuarioOrgId,
          perfilFornecedorId: perfilFornLongeId,
          modo: ModoPedidoAgora.ENTREGA,
          status: StatusPedidoAgora.AGUARDANDO,
          subtotal: new Prisma.Decimal(100),
          taxaEntrega: new Prisma.Decimal(20),
          total: new Prisma.Decimal(120),
          criadoEm: agoraBase,
        },
      });

      // 1. Relógio falso: T + 4 segundos (entre 3 e 8s)
      const t4s = new Date(agoraBase.getTime() + 4000);
      const ciclo1 = await modoDemoService.processarCicloDemo(t4s);
      expect(ciclo1.pedidosAceitos).toBe(1);

      // Pedido demo deve ter passado para ACEITO
      const pedidoDemoAtualizado = await prisma.pedidoAgora.findUnique({
        where: { id: pedidoDemo.id },
        include: { historico: true },
      });
      expect(pedidoDemoAtualizado?.status).toBe(StatusPedidoAgora.ACEITO);
      expect(
        pedidoDemoAtualizado?.historico.some(
          (h) => h.statusNovo === StatusPedidoAgora.ACEITO && h.autorDescricao === 'MODO_DEMO',
        ),
      ).toBe(true);

      // Pedido não-demo deve continuar AGUARDANDO
      const pedidoNaoDemoAtualizado = await prisma.pedidoAgora.findUnique({
        where: { id: pedidoNaoDemo.id },
      });
      expect(pedidoNaoDemoAtualizado?.status).toBe(StatusPedidoAgora.AGUARDANDO);

      // 2. Relógio falso: T + 15 segundos (+11s após aceite) -> PREPARANDO
      const t15s = new Date(t4s.getTime() + 11000);
      const ciclo2 = await modoDemoService.processarCicloDemo(t15s);
      expect(ciclo2.pedidosAvancados).toBe(1);

      const pedidoPreparando = await prisma.pedidoAgora.findUnique({
        where: { id: pedidoDemo.id },
      });
      expect(pedidoPreparando?.status).toBe(StatusPedidoAgora.PREPARANDO);

      // 3. Relógio falso: T + 26 segundos (+11s após preparando) -> A_CAMINHO (modo entrega)
      const t26s = new Date(t15s.getTime() + 11000);
      const ciclo3 = await modoDemoService.processarCicloDemo(t26s);
      expect(ciclo3.pedidosAvancados).toBe(1);

      const pedidoACaminho = await prisma.pedidoAgora.findUnique({
        where: { id: pedidoDemo.id },
      });
      expect(pedidoACaminho?.status).toBe(StatusPedidoAgora.A_CAMINHO);

      // 4. Relógio falso: T + 37 segundos (+11s após a_caminho) -> CONCLUIDO
      const t37s = new Date(t26s.getTime() + 11000);
      const ciclo4 = await modoDemoService.processarCicloDemo(t37s);
      expect(ciclo4.pedidosAvancados).toBe(1);

      const pedidoConcluido = await prisma.pedidoAgora.findUnique({
        where: { id: pedidoDemo.id },
      });
      expect(pedidoConcluido?.status).toBe(StatusPedidoAgora.CONCLUIDO);
    });

    it('fornecedor demo responde chamado aberto com preço e vence', async () => {
      const agoraBase = new Date();
      const expiraEm = new Date(agoraBase.getTime() + 10 * 60 * 1000);

      // Cria ChamadoAgora
      const chamado = await prisma.chamadoAgora.create({
        data: {
          clienteId: usuarioOrgId,
          descricao: 'Pizza e refrigerante para festa surpresa',
          orcamentoMaximo: new Prisma.Decimal(80),
          status: StatusChamadoAgora.ABERTO,
          expiraEm,
          categorias: [CategoriaAgora.COMIDA, CategoriaAgora.BEBIDA],
          respostas: {
            create: {
              perfilFornecedorId: perfilFornPertoId, // Fornecedor demo
              respondidoEm: null,
            },
          },
        },
      });

      // Executa ciclo do modo demo
      const ciclo = await modoDemoService.processarCicloDemo(agoraBase);
      expect(ciclo.chamadosRespondidos).toBe(1);

      // O chamado deve ter sido ATENDIDO
      const chamadoAtualizado = await prisma.chamadoAgora.findUnique({
        where: { id: chamado.id },
        include: { respostas: true, pedidosGerados: true },
      });

      expect(chamadoAtualizado?.status).toBe(StatusChamadoAgora.ATENDIDO);
      expect(chamadoAtualizado?.fornecedorVencedorId).toBe(perfilFornPertoId);

      // A resposta do fornecedor demo venceu
      const resposta = chamadoAtualizado?.respostas[0];
      expect(resposta?.venceu).toBe(true);
      expect(resposta?.aceito).toBe(true);
      expect(Number(resposta?.valor)).toBeLessThanOrEqual(80);

      // Um PedidoAgora ACEITO foi gerado decorrente do chamado
      expect(chamadoAtualizado?.pedidosGerados).toHaveLength(1);
      const pedidoGerado = chamadoAtualizado?.pedidosGerados[0];
      expect(pedidoGerado?.status).toBe(StatusPedidoAgora.ACEITO);
      expect(pedidoGerado?.perfilFornecedorId).toBe(perfilFornPertoId);
    });
  });
});
