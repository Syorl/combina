import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { VERSAO_TERMOS_ATUAL } from '../../src/config/termos.config';
import {
  CategoriaServico,
  PerfilUsuario,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusProposta,
  StatusSolicitacao,
} from '../../src/generated/prisma/client';
import { PublicoService } from '../../src/modules/publico/service/publico.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';

describe('Aceite de Termos e Estatísticas Públicas (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let publicoService: PublicoService;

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
    publicoService = app.get(PublicoService);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  describe('Fluxo de Aceite de Termos', () => {
    const timestamp = () => `${Date.now()}-${Math.floor(Math.random() * 100000)}`;

    it('recusa cadastro sem aceiteTermosVersao (400)', async () => {
      const email = `termo-sem-${timestamp()}@teste.com`;
      const resposta = await request(app.getHttpServer())
        .post('/auth/cadastro')
        .send({
          nome: 'Usuário Sem Aceite',
          email,
          senha: 'SenhaValida123!',
          perfil: PerfilUsuario.ORGANIZADOR,
        });

      expect(resposta.status).toBe(400);
      expect(JSON.stringify(resposta.body)).toContain('termo');
    });

    it('recusa cadastro com aceiteTermosVersao vazio (400)', async () => {
      const email = `termo-vazio-${timestamp()}@teste.com`;
      const resposta = await request(app.getHttpServer())
        .post('/auth/cadastro')
        .send({
          nome: 'Usuário Versao Vazia',
          email,
          senha: 'SenhaValida123!',
          perfil: PerfilUsuario.ORGANIZADOR,
          aceiteTermosVersao: '   ',
        });

      expect(resposta.status).toBe(400);
    });

    it('grava versão e data no cadastro e GET /conta reflete os dados', async () => {
      const email = `termo-ok-${timestamp()}@teste.com`;
      const antes = new Date();

      const resCadastro = await request(app.getHttpServer())
        .post('/auth/cadastro')
        .send({
          nome: 'Usuário Com Aceite',
          email,
          senha: 'SenhaValida123!',
          perfil: PerfilUsuario.ORGANIZADOR,
          aceiteTermosVersao: VERSAO_TERMOS_ATUAL,
        });

      expect(resCadastro.status).toBe(201);
      const token = resCadastro.body.accessToken;
      const usuarioId = resCadastro.body.usuario.id;

      // Verificar no banco
      const usuarioBanco = await prisma.usuario.findUnique({ where: { id: usuarioId } });
      expect(usuarioBanco?.aceiteTermosVersao).toBe(VERSAO_TERMOS_ATUAL);
      expect(usuarioBanco?.aceiteTermosEm).toBeDefined();
      expect(new Date(usuarioBanco!.aceiteTermosEm!).getTime()).toBeGreaterThanOrEqual(antes.getTime() - 2000);

      // GET /conta devolve os dois e precisaAceitarTermos: false
      const resConta = await request(app.getHttpServer())
        .get('/conta')
        .set('Authorization', `Bearer ${token}`);

      expect(resConta.status).toBe(200);
      expect(resConta.body.aceiteTermosVersao).toBe(VERSAO_TERMOS_ATUAL);
      expect(resConta.body.aceiteTermosEm).toBeDefined();
      expect(resConta.body.precisaAceitarTermos).toBe(false);
    });

    it('se usuário possui versão antiga, GET /conta indica precisaAceitarTermos: true e POST /conta/aceitar-termos registra a nova', async () => {
      const email = `termo-antigo-${timestamp()}@teste.com`;

      const resCadastro = await request(app.getHttpServer())
        .post('/auth/cadastro')
        .send({
          nome: 'Usuário Versão Antiga',
          email,
          senha: 'SenhaValida123!',
          perfil: PerfilUsuario.ORGANIZADOR,
          aceiteTermosVersao: '0.9',
        });

      expect(resCadastro.status).toBe(201);
      const token = resCadastro.body.accessToken;
      const usuarioId = resCadastro.body.usuario.id;

      // GET /conta deve indicar precisaAceitarTermos: true
      const resContaAntes = await request(app.getHttpServer())
        .get('/conta')
        .set('Authorization', `Bearer ${token}`);

      expect(resContaAntes.status).toBe(200);
      expect(resContaAntes.body.aceiteTermosVersao).toBe('0.9');
      expect(resContaAntes.body.precisaAceitarTermos).toBe(true);

      // POST /conta/aceitar-termos registra nova versão
      const resAceitar = await request(app.getHttpServer())
        .post('/conta/aceitar-termos')
        .set('Authorization', `Bearer ${token}`)
        .send({ versao: VERSAO_TERMOS_ATUAL });

      expect(resAceitar.status).toBe(200);
      expect(resAceitar.body.aceiteTermosVersao).toBe(VERSAO_TERMOS_ATUAL);
      expect(resAceitar.body.precisaAceitarTermos).toBe(false);

      // Subsequente GET /conta
      const resContaDepois = await request(app.getHttpServer())
        .get('/conta')
        .set('Authorization', `Bearer ${token}`);

      expect(resContaDepois.status).toBe(200);
      expect(resContaDepois.body.aceiteTermosVersao).toBe(VERSAO_TERMOS_ATUAL);
      expect(resContaDepois.body.precisaAceitarTermos).toBe(false);
    });
  });

  describe('Estatísticas Públicas', () => {
    const timestamp = () => `${Date.now()}-${Math.floor(Math.random() * 100000)}`;

    it('GET /publico/estatisticas funciona sem login e retorna somente agregados', async () => {
      publicoService.limparCache();

      const resposta = await request(app.getHttpServer())
        .get('/publico/estatisticas');

      expect(resposta.status).toBe(200);
      expect(resposta.body).toHaveProperty('fornecedoresAprovados');
      expect(resposta.body).toHaveProperty('cidadesAtendidas');
      expect(resposta.body).toHaveProperty('categorias');
      expect(resposta.body).toHaveProperty('eventosRealizados');

      expect(typeof resposta.body.fornecedoresAprovados).toBe('number');
      expect(typeof resposta.body.cidadesAtendidas).toBe('number');
      expect(typeof resposta.body.categorias).toBe('number');
      expect(typeof resposta.body.eventosRealizados).toBe('number');

      // Verifica que não há campos individuais expostos
      expect(resposta.body.usuarios).toBeUndefined();
      expect(resposta.body.fornecedores).toBeUndefined();
      expect(resposta.body.emails).toBeUndefined();
      expect(resposta.body.nomes).toBeUndefined();
    });

    it('calcula métricas corretamente com dados criados e respeita cache em memória de 10 min', async () => {
      publicoService.limparCache();
      const base = await request(app.getHttpServer()).get('/publico/estatisticas');
      const baseForn = base.body.fornecedoresAprovados;
      const baseEventos = base.body.eventosRealizados;

      const sufixo = timestamp();

      // 1. Criar organizador
      const emailOrg = `org-stats-${sufixo}@teste.com`;
      const resOrg = await request(app.getHttpServer())
        .post('/auth/cadastro')
        .send({
          nome: 'Org Stats',
          email: emailOrg,
          senha: 'SenhaValida123!',
          perfil: PerfilUsuario.ORGANIZADOR,
          aceiteTermosVersao: VERSAO_TERMOS_ATUAL,
        });
      const orgId = resOrg.body.usuario.id;

      // 2. Criar fornecedor aprovado
      const emailForn = `forn-stats-${sufixo}@teste.com`;
      const resForn = await request(app.getHttpServer())
        .post('/auth/cadastro')
        .send({
          nome: 'Forn Stats',
          email: emailForn,
          senha: 'SenhaValida123!',
          perfil: PerfilUsuario.FORNECEDOR,
          aceiteTermosVersao: VERSAO_TERMOS_ATUAL,
        });
      const fornUsuarioId = resForn.body.usuario.id;

      const perfil = await prisma.perfilFornecedor.create({
        data: {
          usuarioId: fornUsuarioId,
          nomeComercial: `Comercial Stats ${sufixo}`,
          descricao: 'Fornecedor para testes de estatísticas',
          municipioId: 3550308,
          cidade: `Cidade-${sufixo}`,
          uf: 'SP',
          statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
          servicos: {
            create: {
              categoria: CategoriaServico.BUFFET,
              titulo: 'Buffet Especial',
              descricao: 'Buffet para eventos',
            },
          },
        },
      });

      // 3. Criar evento e contratação ativa
      const evento = await prisma.evento.create({
        data: {
          organizadorId: orgId,
          nome: `Casamento Stats ${sufixo}`,
          tipoEvento: 'CASAMENTO',
          data: new Date(Date.now() - 86400000), // evento já realizado (ontem)
          municipioId: 3550308,
          cidade: `Cidade-${sufixo}`,
          uf: 'SP',
        },
      });

      const servico = await prisma.servico.findFirst({
        where: { perfilFornecedorId: perfil.id },
      });

      const solicitacao = await prisma.solicitacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfil.id,
          servicoId: servico!.id,
          mensagem: 'Solicitação de buffet para casamento',
          status: StatusSolicitacao.CONTRATADA,
        },
      });

      const proposta = await prisma.proposta.create({
        data: {
          solicitacaoId: solicitacao.id,
          valor: 1500,
          descricao: 'Proposta de buffet completo',
          validaAte: new Date(Date.now() + 86400000),
          status: StatusProposta.ACEITA,
        },
      });

      await prisma.contratacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfil.id,
          propostaId: proposta.id,
          valor: 1500,
          status: StatusContratacao.ATIVA,
        },
      });

      // Se cache não foi limpo, chamada ainda devolve valor base
      const comCache = await request(app.getHttpServer()).get('/publico/estatisticas');
      expect(comCache.body.fornecedoresAprovados).toBe(baseForn);

      // Ao limpar cache, nova consulta reflete os novos dados agregados
      publicoService.limparCache();
      const atualizada = await request(app.getHttpServer()).get('/publico/estatisticas');
      expect(atualizada.body.fornecedoresAprovados).toBe(baseForn + 1);
      expect(atualizada.body.eventosRealizados).toBe(baseEventos + 1);
    });
  });
});
