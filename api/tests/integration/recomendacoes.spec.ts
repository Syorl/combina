import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';
import {
  CategoriaAgora,
  CategoriaServico,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusEvento,
  StatusProposta,
  StatusSolicitacao,
} from '../../src/generated/prisma/client';

describe('Recomendações (Integração HTTP)', () => {
  jest.setTimeout(60000);

  let app: INestApplication;
  let prisma: PrismaService;

  let tokenOrg: string;
  let usuarioOrgId: string;

  let tokenForn: string;
  let usuarioFornId: string;
  let perfilForn1Id: string;
  let perfilForn2Id: string;
  let eventoId: string;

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

    // 1. Cadastra Organizador
    const resOrg = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Juliana Organizadora',
      email: `juliana_${sufixo}@teste.combina.dev`,
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
      aceiteTermosVersao: '1.0',
    });
    tokenOrg = resOrg.body.accessToken;
    usuarioOrgId = resOrg.body.usuario.id;

    // 2. Cadastra Fornecedor 1 (Buffet)
    const emailForn1 = `forn1_${sufixo}@teste.combina.dev`;
    const resForn1 = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Carlos Buffet Master',
      email: emailForn1,
      senha: 'SenhaSegura123!',
      perfil: 'FORNECEDOR',
      aceiteTermosVersao: '1.0',
    });
    tokenForn = resForn1.body.accessToken;
    usuarioFornId = resForn1.body.usuario.id;

    const perfilForn1 = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: usuarioFornId,
        nomeComercial: `Buffet Master ${sufixo}`,
        descricao: 'Buffet completo',
        cidade: 'São Paulo',
        uf: 'SP',
        municipioId: 3550308,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      },
    });
    perfilForn1Id = perfilForn1.id;

    await prisma.servico.create({
      data: {
        perfilFornecedorId: perfilForn1Id,
        titulo: 'Buffet Completo de Casamento',
        descricao: 'Cardápio gourmet completo',
        categoria: CategoriaServico.BUFFET,
        precoBase: 3500.0,
        ativo: true,
      },
    });

    // 3. Cadastra Fornecedor 2 (Bebidas)
    const emailForn2 = `forn2_${sufixo}@teste.combina.dev`;
    const userForn2 = await prisma.usuario.create({
      data: {
        nome: 'Marcos Chopp & Bebidas',
        email: emailForn2,
        senhaHash: await gerarHashSenha('SenhaForte123!'),
        perfil: 'FORNECEDOR',
      },
    });

    const perfilForn2 = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: userForn2.id,
        nomeComercial: `Chopp Express ${sufixo}`,
        descricao: 'Bebidas geladas e chopp artesanal',
        cidade: 'São Paulo',
        uf: 'SP',
        municipioId: 3550308,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      },
    });
    perfilForn2Id = perfilForn2.id;

    await prisma.servico.create({
      data: {
        perfilFornecedorId: perfilForn2Id,
        titulo: 'Estação de Chopp Artesanal',
        descricao: 'Barril 50L com chopeira',
        categoria: CategoriaServico.BEBIDAS,
        precoBase: 900.0,
        ativo: true,
      },
    });

    // 4. Cria evento contratando os dois fornecedores para gerar coocorrência real
    const evento = await prisma.evento.create({
      data: {
        organizadorId: usuarioOrgId,
        nome: `Casamento de Teste ${sufixo}`,
        data: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
        cidade: 'São Paulo',
        uf: 'SP',
        municipioId: 3550308,
        status: StatusEvento.ATIVO,
      },
    });
    eventoId = evento.id;

    // Contratação Fornecedor 1
    const solicitacao1 = await prisma.solicitacao.create({
      data: {
        eventoId: evento.id,
        perfilFornecedorId: perfilForn1Id,
        mensagem: 'Proposta de buffet',
      },
    });
    const proposta1 = await prisma.proposta.create({
      data: {
        solicitacaoId: solicitacao1.id,
        descricao: 'Buffet completo para casamento',
        valor: 3500.0,
        validaAte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        status: StatusProposta.ACEITA,
      },
    });
    await prisma.contratacao.create({
      data: {
        eventoId: evento.id,
        propostaId: proposta1.id,
        perfilFornecedorId: perfilForn1Id,
        valor: 3500.0,
        status: StatusContratacao.ATIVA,
      },
    });

    // Contratação Fornecedor 2
    const solicitacao2 = await prisma.solicitacao.create({
      data: {
        eventoId: evento.id,
        perfilFornecedorId: perfilForn2Id,
        mensagem: 'Proposta de bebidas',
      },
    });
    const proposta2 = await prisma.proposta.create({
      data: {
        solicitacaoId: solicitacao2.id,
        descricao: 'Estação de chopp artesanal e bebidas',
        valor: 900.0,
        validaAte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        status: StatusProposta.ACEITA,
      },
    });
    await prisma.contratacao.create({
      data: {
        eventoId: evento.id,
        propostaId: proposta2.id,
        perfilFornecedorId: perfilForn2Id,
        valor: 900.0,
        status: StatusContratacao.ATIVA,
      },
    });

    // Favorita o Fornecedor 2
    await prisma.favorito.create({
      data: {
        organizadorId: usuarioOrgId,
        perfilFornecedorId: perfilForn2Id,
      },
    });
  });

  describe('GET /recomendacoes/quem-contratou/:fornecedorId', () => {
    it('deve retornar coocorrências reais de contratações sem expor dados pessoais de clientes', async () => {
      const res = await request(app.getHttpServer())
        .get(`/recomendacoes/quem-contratou/${perfilForn1Id}`)
        .expect(200);

      expect(res.body).toHaveProperty('fornecedorBase');
      expect(res.body.fornecedorBase.id).toBe(perfilForn1Id);
      expect(res.body).toHaveProperty('fornecedoresRecomendados');
      expect(Array.isArray(res.body.fornecedoresRecomendados)).toBe(true);

      // Deve ter recomendado o Fornecedor 2 (contratado no mesmo evento)
      const forn2Rec = res.body.fornecedoresRecomendados.find(
        (f: any) => f.id === perfilForn2Id,
      );
      expect(forn2Rec).toBeDefined();

      // Garante sanitização de dados: sem dados de outros organizadores
      expect(JSON.stringify(res.body)).not.toContain('Juliana');
      expect(JSON.stringify(res.body)).not.toContain('@teste.combina.dev');
    });

    it('deve retornar 404 se fornecedor não existir', async () => {
      const fakeUuid = '00000000-0000-0000-0000-000000000000';
      await request(app.getHttpServer())
        .get(`/recomendacoes/quem-contratou/${fakeUuid}`)
        .expect(404);
    });
  });

  describe('GET /recomendacoes/evento/:eventoId', () => {
    it('deve retornar categorias faltantes com mensagem amigável para completar o evento', async () => {
      const res = await request(app.getHttpServer())
        .get(`/recomendacoes/evento/${eventoId}`)
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(200);

      expect(res.body).toHaveProperty('categoriasContratadas');
      expect(res.body).toHaveProperty('categoriasFaltando');
      expect(res.body).toHaveProperty('mensagem');
      expect(res.body.mensagem).toContain('Complete seu evento');
      expect(res.body).toHaveProperty('fornecedoresSugeridos');
    });

    it('exige login (401)', async () => {
      await request(app.getHttpServer())
        .get(`/recomendacoes/evento/${eventoId}`)
        .expect(401);
    });

    it('fornecedor não acessa (403) e outro organizador recebe 404 (IDOR)', async () => {
      await request(app.getHttpServer())
        .get(`/recomendacoes/evento/${eventoId}`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(403);

      const outro = await request(app.getHttpServer()).post('/auth/cadastro').send({
        nome: 'Outra Organizadora',
        email: `outra_${Math.random().toString(36).substring(2, 8)}@teste.combina.dev`,
        senha: 'SenhaSegura123!',
        perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });
      await request(app.getHttpServer())
        .get(`/recomendacoes/evento/${eventoId}`)
        .set('Authorization', `Bearer ${outro.body.accessToken}`)
        .expect(404);
    });
  });

  describe('GET /recomendacoes/agora/complementos', () => {
    it('deve sugerir complementos como GELO_CARVAO e BEBIDA para COMIDA', async () => {
      // Cadastra um item de gelo ativo no Agora
      await prisma.disponibilidadeAgora.create({
        data: {
          perfilFornecedorId: perfilForn2Id,
          aberto: true,
          capacidadePedidosSimultaneos: 5,
        },
      });

      await prisma.itemAgora.create({
        data: {
          perfilFornecedorId: perfilForn2Id,
          categoria: CategoriaAgora.GELO_CARVAO,
          nome: 'Saco de Gelo Filtrado 5kg',
          preco: 12.0,
          ativo: true,
        },
      });

      const res = await request(app.getHttpServer())
        .get('/recomendacoes/agora/complementos?categoria=COMIDA')
        .expect(200);

      expect(res.body).toHaveProperty('categoriasComplementares');
      expect(res.body.categoriasComplementares).toContain('GELO_CARVAO');
      expect(res.body).toHaveProperty('itens');
      const itemGelo = res.body.itens.find((i: any) => i.categoria === 'GELO_CARVAO');
      expect(itemGelo).toBeDefined();
    });
  });

  describe('Rotas autenticadas do organizador', () => {
    it('GET /recomendacoes/organizador/peca-de-novo deve exigir login e retornar histórico', async () => {
      await request(app.getHttpServer())
        .get('/recomendacoes/organizador/peca-de-novo')
        .expect(401);

      const res = await request(app.getHttpServer())
        .get('/recomendacoes/organizador/peca-de-novo')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(1);
    });

    it('GET /recomendacoes/organizador/favoritos-perto deve retornar os favoritos do organizador', async () => {
      await request(app.getHttpServer())
        .get('/recomendacoes/organizador/favoritos-perto')
        .expect(401);

      const res = await request(app.getHttpServer())
        .get('/recomendacoes/organizador/favoritos-perto')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);
      const fav = res.body.find((f: any) => f.id === perfilForn2Id);
      expect(fav).toBeDefined();
    });
  });
});
