import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import {
  CategoriaServico,
  PapelAvaliacao,
  PerfilUsuario,
  Prisma,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusEvento,
  StatusProposta,
  StatusSolicitacao,
} from '../../src/generated/prisma/client';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { cadastrarUsuario } from './helpers';

describe('API Vitrine Pública e Comparador (Integração)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let tokenOrg: string;
  let orgUsuarioId: string;
  let tokenFornA: string;
  let fornAUsuarioId: string;
  let perfilFornAId: string;
  let fornBUsuarioId: string;
  let perfilFornBId: string;
  let fornDUsuarioId: string;
  let perfilFornDId: string;
  let bairroCentroId: string;
  let municipioIbge: number;

  beforeAll(async () => {
    jest.spyOn(ThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true);

    const modulo: TestingModule = await Test.createTestingModule({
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

    app = modulo.createNestApplication();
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
    municipioIbge = 3550308; // São Paulo

    // Criar bairro Centro
    const bairro = await prisma.bairro.create({
      data: {
        municipioId: municipioIbge,
        nome: 'Centro',
        nomeBusca: 'centro',
        latitude: new Prisma.Decimal(-23.5489),
        longitude: new Prisma.Decimal(-46.6388),
      },
    });
    bairroCentroId = bairro.id;

    // 1. Cadastrar Organizador ("Carlos Silva")
    const resOrg = await cadastrarUsuario(app, {
      nome: 'Carlos Silva',
      email: 'carlos.silva@teste.com',
      senha: 'SenhaSegura123!',
      perfil: PerfilUsuario.ORGANIZADOR,
    });
    tokenOrg = resOrg.body.accessToken;
    orgUsuarioId = resOrg.body.usuario.id;

    // 2. Cadastrar Fornecedor A (Aprovado, Verificado)
    const resFornA = await cadastrarUsuario(app, {
      nome: 'Dono Fornecedor A',
      email: 'forn.a@teste.com',
      senha: 'SenhaSegura123!',
      perfil: PerfilUsuario.FORNECEDOR,
    });
    tokenFornA = resFornA.body.accessToken;
    fornAUsuarioId = resFornA.body.usuario.id;

    const perfilA = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: fornAUsuarioId,
        nomeComercial: 'Buffet Estrela Dourada',
        descricao: 'Buffet requintado para casamentos e formaturas',
        municipioId: municipioIbge,
        cidade: 'São Paulo',
        uf: 'SP',
        bairroId: bairroCentroId,
        raioAtendimentoKm: 50,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        verificado: true,
        logoUrl: 'https://exemplo.com/logo-a.webp',
        capaUrl: 'https://exemplo.com/capa-a.webp',
      },
    });
    perfilFornAId = perfilA.id;

    // Criar serviço ativo para Fornecedor A
    await prisma.servico.create({
      data: {
        perfilFornecedorId: perfilFornAId,
        categoria: CategoriaServico.BUFFET,
        titulo: 'Cardápio Premium',
        descricao: 'Buffet completo 5 tempos',
        precoBase: new Prisma.Decimal('1800.00'),
        ativo: true,
      },
    });

    // Criar pacote para Fornecedor A com precoAPartirDe
    await prisma.pacote.create({
      data: {
        perfilFornecedorId: perfilFornAId,
        nome: 'Pacote Básico Buffet',
        descricao: 'Buffet para 100 pessoas',
        precoAPartirDe: new Prisma.Decimal('1500.00'),
        ativo: true,
      },
    });

    // 3. Cadastrar Fornecedor B (Pendente)
    const resFornB = await cadastrarUsuario(app, {
      nome: 'Dono Fornecedor B',
      email: 'forn.b@teste.com',
      senha: 'SenhaSegura123!',
      perfil: PerfilUsuario.FORNECEDOR,
    });
    fornBUsuarioId = resFornB.body.usuario.id;

    const perfilB = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: fornBUsuarioId,
        nomeComercial: 'Fotografia Invisível Pendente',
        descricao: 'Fotógrafo em aprovação',
        municipioId: municipioIbge,
        cidade: 'São Paulo',
        uf: 'SP',
        bairroId: bairroCentroId,
        raioAtendimentoKm: 30,
        statusAprovacao: StatusAprovacaoFornecedor.PENDENTE,
        verificado: false,
      },
    });
    perfilFornBId = perfilB.id;

    await prisma.servico.create({
      data: {
        perfilFornecedorId: perfilFornBId,
        categoria: CategoriaServico.FOTOGRAFIA,
        titulo: 'Cobertura Fotográfica',
        descricao: 'Fotos ilimitadas',
        precoBase: new Prisma.Decimal('1200.00'),
        ativo: true,
      },
    });

    // 4. Cadastrar Fornecedor D (Aprovado, mas usuário bloqueado)
    const resFornD = await cadastrarUsuario(app, {
      nome: 'Dono Fornecedor D',
      email: 'forn.d@teste.com',
      senha: 'SenhaSegura123!',
      perfil: PerfilUsuario.FORNECEDOR,
    });
    fornDUsuarioId = resFornD.body.usuario.id;

    await prisma.usuario.update({
      where: { id: fornDUsuarioId },
      data: { bloqueadoEm: new Date() },
    });

    const perfilD = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: fornDUsuarioId,
        nomeComercial: 'Decoração Bloqueada',
        descricao: 'Fornecedor bloqueado pela moderação',
        municipioId: municipioIbge,
        cidade: 'São Paulo',
        uf: 'SP',
        bairroId: bairroCentroId,
        raioAtendimentoKm: 30,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      },
    });
    perfilFornDId = perfilD.id;

    await prisma.servico.create({
      data: {
        perfilFornecedorId: perfilFornDId,
        categoria: CategoriaServico.DECORACAO,
        titulo: 'Decor Clássica',
        descricao: 'Flores e arcos',
        precoBase: new Prisma.Decimal('2000.00'),
        ativo: true,
      },
    });
  });

  describe('GET /publico/fornecedores', () => {
    it('deve listar vitrine pública sem login, apenas com fornecedores aprovados e não bloqueados', async () => {
      const res = await request(app.getHttpServer())
        .get('/publico/fornecedores')
        .expect(200);

      expect(res.body.dados).toBeDefined();
      expect(Array.isArray(res.body.dados)).toBe(true);

      const ids = res.body.dados.map((f: any) => f.id);
      expect(ids).toContain(perfilFornAId);
      expect(ids).not.toContain(perfilFornBId); // Pendente não aparece
      expect(ids).not.toContain(perfilFornDId); // Bloqueado não aparece

      const fA = res.body.dados.find((f: any) => f.id === perfilFornAId);
      expect(fA).toBeDefined();

      // Campos públicos esperados
      expect(fA.nomeComercial).toBe('Buffet Estrela Dourada');
      expect(fA.categoria).toBe(CategoriaServico.BUFFET);
      expect(fA.cidade).toBe('São Paulo');
      expect(fA.uf).toBe('SP');
      expect(fA.bairro).toBe('Centro');
      expect(fA.verificado).toBe(true);
      expect(typeof fA.respondeRapido).toBe('boolean');
      expect(fA.logoUrl).toBe('https://exemplo.com/logo-a.webp');
      expect(fA.capaUrl).toBe('https://exemplo.com/capa-a.webp');
      expect(fA.precoAPartirDe).toBe(1500);

      // Campos privados devem estar rigorosamente ausentes
      expect(fA.favorito).toBeUndefined();
      expect(fA.usuarioId).toBeUndefined();
      expect(fA.dono).toBeUndefined();
      expect(fA.telefone).toBeUndefined();
      expect(fA.email).toBeUndefined();
      expect(fA.latitude).toBeUndefined();
      expect(fA.longitude).toBeUndefined();
      expect(fA.distanciaKm).toBeUndefined();
    });

    it('deve filtrar fornecedores por município, categoria e bairro', async () => {
      // Filtro que bate com o fornecedor A
      const resOk = await request(app.getHttpServer())
        .get('/publico/fornecedores')
        .query({
          municipioId: municipioIbge,
          categoria: CategoriaServico.BUFFET,
          bairroId: bairroCentroId,
        })
        .expect(200);

      expect(resOk.body.dados.map((f: any) => f.id)).toContain(perfilFornAId);

      // Filtro por categoria diferente não deve retornar o Fornecedor A
      const resVazio = await request(app.getHttpServer())
        .get('/publico/fornecedores')
        .query({
          categoria: CategoriaServico.FOTOGRAFIA,
        })
        .expect(200);

      expect(resVazio.body.dados).toHaveLength(0);
    });

    it('deve respeitar limite máximo de paginação (porPagina acima de 50 rejeita com 400)', async () => {
      await request(app.getHttpServer())
        .get('/publico/fornecedores')
        .query({ porPagina: 100 })
        .expect(400);
    });
  });

  describe('GET /publico/fornecedores/:id', () => {
    it('deve retornar loja pública sem login para fornecedor aprovado, sem campos privados', async () => {
      const res = await request(app.getHttpServer())
        .get(`/publico/fornecedores/${perfilFornAId}`)
        .expect(200);

      expect(res.body.id).toBe(perfilFornAId);
      expect(res.body.nomeComercial).toBe('Buffet Estrela Dourada');
      expect(res.body.verificado).toBe(true);
      expect(typeof res.body.respondeRapido).toBe('boolean');
      expect(res.body.servicos).toBeDefined();

      // Campos privados rigorosamente ausentes
      expect(res.body.favorito).toBeUndefined();
      expect(res.body.usuarioId).toBeUndefined();
      expect(res.body.telefone).toBeUndefined();
      expect(res.body.email).toBeUndefined();
      expect(res.body.latitude).toBeUndefined();
      expect(res.body.longitude).toBeUndefined();
      expect(res.body.distanciaKm).toBeUndefined();
    });

    it('deve expor respondeRapido: true na loja pública quando fornecedor responde rapidamente', async () => {
      // Cria evento ativo para vincular a solicitação
      const evento = await prisma.evento.create({
        data: {
          organizadorId: orgUsuarioId,
          nome: 'Evento Teste Resposta',
          data: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          municipioId: municipioIbge,
          cidade: 'São Paulo',
          uf: 'SP',
          status: StatusEvento.ATIVO,
        },
      });

      const agora = Date.now();
      const solicitacao = await prisma.solicitacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfilFornAId,
          mensagem: 'Dúvida rápida sobre orçamento',
          status: StatusSolicitacao.RESPONDIDA,
          criadoEm: new Date(agora - 2 * 24 * 60 * 60 * 1000),
        },
      });

      await prisma.proposta.create({
        data: {
          solicitacaoId: solicitacao.id,
          valor: new Prisma.Decimal('1500.00'),
          percentualSinal: 20,
          valorSinal: new Prisma.Decimal('300.00'),
          saldoRestante: new Prisma.Decimal('1200.00'),
          descricao: 'Proposta rápida',
          validaAte: new Date(agora + 7 * 24 * 60 * 60 * 1000),
          status: StatusProposta.ENVIADA,
          criadoEm: new Date(solicitacao.criadoEm.getTime() + 20 * 60 * 1000),
        },
      });

      const resLoja = await request(app.getHttpServer())
        .get(`/publico/fornecedores/${perfilFornAId}`)
        .expect(200);

      expect(resLoja.body.respondeRapido).toBe(true);

      const resVitrine = await request(app.getHttpServer())
        .get('/publico/fornecedores')
        .expect(200);

      const item = resVitrine.body.dados.find((f: any) => f.id === perfilFornAId);
      expect(item?.respondeRapido).toBe(true);
    });

    it('deve retornar 404 para fornecedor não aprovado ou inexistente', async () => {
      // Pendente retorna 404
      await request(app.getHttpServer())
        .get(`/publico/fornecedores/${perfilFornBId}`)
        .expect(404);

      // Bloqueado retorna 404
      await request(app.getHttpServer())
        .get(`/publico/fornecedores/${perfilFornDId}`)
        .expect(404);

      // Inexistente retorna 404
      await request(app.getHttpServer())
        .get('/publico/fornecedores/00000000-0000-4000-8000-000000000000')
        .expect(404);
    });
  });

  describe('GET /publico/fornecedores/:id/avaliacoes', () => {
    it('deve retornar avaliações públicas sem login, excluindo ocultadas e abreviando nome do autor', async () => {
      // Criar evento e contratação para vincular avaliações
      const evento = await prisma.evento.create({
        data: {
          organizadorId: orgUsuarioId,
          nome: 'Casamento Carlos e Maria',
          data: new Date(Date.now() + 30 * 86_400_000),
          municipioId: municipioIbge,
          cidade: 'São Paulo',
          uf: 'SP',
          status: StatusEvento.ATIVO,
        },
      });

      const solicitacao = await prisma.solicitacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfilFornAId,
          servicoId: (await prisma.servico.findFirstOrThrow({ where: { perfilFornecedorId: perfilFornAId } })).id,
          mensagem: 'Gostaria de proposta',
          status: StatusSolicitacao.CONTRATADA,
        },
      });

      const proposta = await prisma.proposta.create({
        data: {
          solicitacaoId: solicitacao.id,
          valor: new Prisma.Decimal('1800.00'),
          percentualSinal: 40,
          valorSinal: new Prisma.Decimal('720.00'),
          saldoRestante: new Prisma.Decimal('1080.00'),
          descricao: 'Proposta Buffet',
          validaAte: new Date(Date.now() + 10 * 86_400_000),
          status: StatusProposta.ACEITA,
        },
      });

      const contratacao1 = await prisma.contratacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfilFornAId,
          propostaId: proposta.id,
          valor: new Prisma.Decimal('1800.00'),
          status: StatusContratacao.CONCLUIDA,
        },
      });

      // Avaliação 1: Publicada e Visível
      const av1 = await prisma.avaliacao.create({
        data: {
          contratacaoId: contratacao1.id,
          autor: PapelAvaliacao.ORGANIZADOR,
          nota: new Prisma.Decimal('5.0'),
          comentario: 'Serviço espetacular!',
          revelada: true,
          ocultadaEm: null,
        },
      });

      // Segunda contratação para ter avaliação oculta (revelada = false)
      const solicitacao2 = await prisma.solicitacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfilFornAId,
          servicoId: (await prisma.servico.findFirstOrThrow({ where: { perfilFornecedorId: perfilFornAId } })).id,
          mensagem: 'Pedido 2',
          status: StatusSolicitacao.CONTRATADA,
        },
      });

      const proposta2 = await prisma.proposta.create({
        data: {
          solicitacaoId: solicitacao2.id,
          valor: new Prisma.Decimal('2000.00'),
          percentualSinal: 40,
          valorSinal: new Prisma.Decimal('800.00'),
          saldoRestante: new Prisma.Decimal('1200.00'),
          descricao: 'Proposta 2',
          validaAte: new Date(Date.now() + 10 * 86_400_000),
          status: StatusProposta.ACEITA,
        },
      });

      const contratacao2 = await prisma.contratacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfilFornAId,
          propostaId: proposta2.id,
          valor: new Prisma.Decimal('2000.00'),
          status: StatusContratacao.CONCLUIDA,
        },
      });

      // Avaliação 2: revelada = false (não deve aparecer)
      await prisma.avaliacao.create({
        data: {
          contratacaoId: contratacao2.id,
          autor: PapelAvaliacao.ORGANIZADOR,
          nota: new Prisma.Decimal('4.0'),
          comentario: 'Ainda em período de sigilo mútuo',
          revelada: false,
          ocultadaEm: null,
        },
      });

      // Terceira contratação para avaliação moderada (ocultadaEm != null)
      const solicitacao3 = await prisma.solicitacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfilFornAId,
          servicoId: (await prisma.servico.findFirstOrThrow({ where: { perfilFornecedorId: perfilFornAId } })).id,
          mensagem: 'Pedido 3',
          status: StatusSolicitacao.CONTRATADA,
        },
      });

      const proposta3 = await prisma.proposta.create({
        data: {
          solicitacaoId: solicitacao3.id,
          valor: new Prisma.Decimal('2200.00'),
          percentualSinal: 40,
          valorSinal: new Prisma.Decimal('880.00'),
          saldoRestante: new Prisma.Decimal('1320.00'),
          descricao: 'Proposta 3',
          validaAte: new Date(Date.now() + 10 * 86_400_000),
          status: StatusProposta.ACEITA,
        },
      });

      const contratacao3 = await prisma.contratacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfilFornAId,
          propostaId: proposta3.id,
          valor: new Prisma.Decimal('2200.00'),
          status: StatusContratacao.CONCLUIDA,
        },
      });

      // Avaliação 3: ocultada pela moderação (não deve aparecer)
      await prisma.avaliacao.create({
        data: {
          contratacaoId: contratacao3.id,
          autor: PapelAvaliacao.ORGANIZADOR,
          nota: new Prisma.Decimal('1.0'),
          comentario: 'Comentário ofensivo ocultado',
          revelada: true,
          ocultadaEm: new Date(),
        },
      });

      // Buscar avaliações públicas sem login
      const res = await request(app.getHttpServer())
        .get(`/publico/fornecedores/${perfilFornAId}/avaliacoes`)
        .expect(200);

      expect(res.body.dados).toHaveLength(1);
      const avRetornada = res.body.dados[0];
      expect(avRetornada.id).toBe(av1.id);
      expect(avRetornada.comentario).toBe('Serviço espetacular!');

      // Nome do autor deve estar abreviado ("Carlos Silva" -> "Carlos S.")
      expect(avRetornada.autorNome).toBe('Carlos S.');
      expect(avRetornada.organizador.nomeAbreviado).toBe('Carlos S.');
      // O sobrenome completo não pode vazar
      expect(JSON.stringify(res.body)).not.toContain('Carlos Silva');
    });

    it('deve retornar 404 para fornecedor não aprovado em avaliações', async () => {
      await request(app.getHttpServer())
        .get(`/publico/fornecedores/${perfilFornBId}/avaliacoes`)
        .expect(404);
    });
  });

  describe('GET /publico/vitrines', () => {
    it('deve retornar combinações distintas com pelo menos 1 fornecedor aprovado para o sitemap', async () => {
      const res = await request(app.getHttpServer())
        .get('/publico/vitrines')
        .expect(200);

      expect(Array.isArray(res.body)).toBe(true);

      // Deve conter a vitrine do Fornecedor A (SP, São Paulo, BUFFET, Centro)
      const vitrineA = res.body.find(
        (v: any) =>
          v.uf === 'SP' &&
          v.cidade === 'São Paulo' &&
          v.categoria === CategoriaServico.BUFFET &&
          v.bairro === 'Centro',
      );
      expect(vitrineA).toBeDefined();
      expect(vitrineA.totalFornecedores).toBeGreaterThanOrEqual(1);

      // NÃO deve conter a categoria FOTOGRAFIA (pois o Fornecedor B é PENDENTE)
      const vitrineB = res.body.find(
        (v: any) =>
          v.uf === 'SP' &&
          v.cidade === 'São Paulo' &&
          v.categoria === CategoriaServico.FOTOGRAFIA,
      );
      expect(vitrineB).toBeUndefined();

      // NÃO deve conter a categoria DECORACAO (pois o Fornecedor D é BLOQUEADO)
      const vitrineD = res.body.find(
        (v: any) =>
          v.uf === 'SP' &&
          v.cidade === 'São Paulo' &&
          v.categoria === CategoriaServico.DECORACAO,
      );
      expect(vitrineD).toBeUndefined();
    });
  });

  describe('Comparador e respondeuEmMinutos', () => {
    it('deve calcular respondeuEmMinutos com base em (proposta.criadoEm - solicitacao.criadoEm)', async () => {
      // 1. Criar outro fornecedor aprovado para comparar
      const resFornE = await cadastrarUsuario(app, {
        nome: 'Dono Fornecedor E',
        email: 'forn.e@teste.com',
        senha: 'SenhaSegura123!',
        perfil: PerfilUsuario.FORNECEDOR,
      });
      const perfilE = await prisma.perfilFornecedor.create({
        data: {
          usuarioId: resFornE.body.usuario.id,
          nomeComercial: 'Buffet Delícias do Sul',
          descricao: 'Outro buffet excelente',
          municipioId: municipioIbge,
          cidade: 'São Paulo',
          uf: 'SP',
          statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
        },
      });

      const servicoA = await prisma.servico.findFirstOrThrow({ where: { perfilFornecedorId: perfilFornAId } });
      const servicoE = await prisma.servico.create({
        data: {
          perfilFornecedorId: perfilE.id,
          categoria: CategoriaServico.BUFFET,
          titulo: 'Buffet Churrasco',
          descricao: 'Churrasco nobre',
          precoBase: new Prisma.Decimal('1600.00'),
          ativo: true,
        },
      });

      // 2. Criar Evento
      const evento = await prisma.evento.create({
        data: {
          organizadorId: orgUsuarioId,
          nome: 'Festa de Comparação',
          data: new Date(Date.now() + 60 * 86_400_000),
          municipioId: municipioIbge,
          cidade: 'São Paulo',
          uf: 'SP',
          status: StatusEvento.ATIVO,
        },
      });

      // 3. Solicitação 1 (criada há 120 minutos) e Proposta 1 (criada há 30 minutos) -> resposta em 90 minutos
      const agora = Date.now();
      const sol1Criado = new Date(agora - 120 * 60 * 1000);
      const prop1Criado = new Date(agora - 30 * 60 * 1000);

      const sol1 = await prisma.solicitacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfilFornAId,
          servicoId: servicoA.id,
          mensagem: 'Orçamento 1',
          status: StatusSolicitacao.RESPONDIDA,
          criadoEm: sol1Criado,
        },
      });

      const prop1 = await prisma.proposta.create({
        data: {
          solicitacaoId: sol1.id,
          valor: new Prisma.Decimal('3000.00'),
          percentualSinal: 40,
          valorSinal: new Prisma.Decimal('1200.00'),
          saldoRestante: new Prisma.Decimal('1800.00'),
          descricao: 'Cardápio Completo',
          validaAte: new Date(Date.now() + 15 * 86_400_000),
          status: StatusProposta.ENVIADA,
          criadoEm: prop1Criado,
        },
      });

      // 4. Solicitação 2 (criada há 60 minutos) e Proposta 2 (criada há 15 minutos) -> resposta em 45 minutos
      const sol2Criado = new Date(agora - 60 * 60 * 1000);
      const prop2Criado = new Date(agora - 15 * 60 * 1000);

      const sol2 = await prisma.solicitacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfilE.id,
          servicoId: servicoE.id,
          mensagem: 'Orçamento 2',
          status: StatusSolicitacao.RESPONDIDA,
          criadoEm: sol2Criado,
        },
      });

      const prop2 = await prisma.proposta.create({
        data: {
          solicitacaoId: sol2.id,
          valor: new Prisma.Decimal('2800.00'),
          percentualSinal: 30,
          valorSinal: new Prisma.Decimal('840.00'),
          saldoRestante: new Prisma.Decimal('1960.00'),
          descricao: 'Cardápio Churrasco',
          validaAte: new Date(Date.now() + 15 * 86_400_000),
          status: StatusProposta.ENVIADA,
          criadoEm: prop2Criado,
        },
      });

      // 5. Chamar endpoint de comparação
      const resComp = await request(app.getHttpServer())
        .get(`/eventos/${evento.id}/propostas/comparar`)
        .set('Authorization', `Bearer ${tokenOrg}`)
        .query({ ids: `${prop1.id},${prop2.id}` })
        .expect(200);

      expect(resComp.body).toHaveLength(2);

      const p1 = resComp.body.find((p: any) => p.id === prop1.id);
      const p2 = resComp.body.find((p: any) => p.id === prop2.id);

      expect(p1).toBeDefined();
      expect(p2).toBeDefined();
      expect(p1.respondeuEmMinutos).toBe(90);
      expect(p2.respondeuEmMinutos).toBe(45);

      // 6. Chamar endpoint de listagem de propostas por solicitação
      const resLista = await request(app.getHttpServer())
        .get(`/solicitacoes/${sol1.id}/propostas`)
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(200);

      expect(resLista.body).toHaveLength(1);
      expect(resLista.body[0].respondeuEmMinutos).toBe(90);
    });
  });
});
