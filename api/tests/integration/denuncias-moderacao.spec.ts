import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';

describe('Denúncias e Moderação (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let tokenOrg: string;
  let usuarioOrgId: string;

  let tokenOrgTerceiro: string;
  let usuarioOrgTerceiroId: string;

  let tokenForn: string;
  let usuarioFornId: string;
  let perfilFornecedorId: string;

  let tokenAdmin: string;
  let usuarioAdminId: string;

  let solicitacaoId: string;
  let contratacaoId: string;
  let avaliacaoId: string;
  let mensagemFornId: string;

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

    // 1. Cadastra Organizador Principal
    const resOrg = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Carlos Organizador',
      email: `carlos_${sufixo}@teste.com`,
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });
    tokenOrg = resOrg.body.accessToken;
    usuarioOrgId = resOrg.body.usuario.id;

    // 2. Cadastra Organizador Terceiro
    const resTerceiro = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Terceiro Silva',
      email: `terceiro_${sufixo}@teste.com`,
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });
    tokenOrgTerceiro = resTerceiro.body.accessToken;
    usuarioOrgTerceiroId = resTerceiro.body.usuario.id;

    // 3. Cadastra Fornecedor
    const resForn = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Buffet Master',
      email: `forn_${sufixo}@teste.com`,
      senha: 'SenhaSegura123!',
      perfil: 'FORNECEDOR',
        aceiteTermosVersao: '1.0',
      });
    tokenForn = resForn.body.accessToken;
    usuarioFornId = resForn.body.usuario.id;

    // 4. Cria Admin
    const emailAdmin = `admin_${sufixo}@teste.com`;
    const senhaHashAdmin = await gerarHashSenha('SenhaAdminForte123!');
    const adminUser = await prisma.usuario.create({
      data: {
        nome: 'Admin Chefe',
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

    // 5. Configura e aprova perfil do fornecedor
    const resPerfil = await request(app.getHttpServer())
      .put('/fornecedores/meu-perfil')
      .set('Authorization', `Bearer ${tokenForn}`)
      .send({
        nomeComercial: 'Buffet Real',
        descricao: 'Buffet para casamentos',
        municipioId: 3509502,
      });
    perfilFornecedorId = resPerfil.body.id;

    await request(app.getHttpServer())
      .post(`/admin/fornecedores/${perfilFornecedorId}/aprovar`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .expect(200);

    // 6. Cria serviço
    const resServico = await request(app.getHttpServer())
      .post('/servicos')
      .set('Authorization', `Bearer ${tokenForn}`)
      .send({
        categoria: 'BUFFET',
        titulo: 'Cardápio Completo',
        descricao: 'Jantar completo',
        precoBase: 5000,
      });

    const dataEventoFuturo = new Date(Date.now() + 86400000 * 30).toISOString();
    const dataValidadeProposta = new Date(Date.now() + 86400000 * 15).toISOString();

    // 7. Cria evento do organizador principal no passado para permitir avaliação
    const resEvento = await request(app.getHttpServer())
      .post('/eventos')
      .set('Authorization', `Bearer ${tokenOrg}`)
      .send({
        nome: 'Festa de Casamento',
        data: dataEventoFuturo,
        municipioId: 3509502,
      })
      .expect(201);
    const eventoId = resEvento.body.id;

    // 8. Cria solicitação, proposta e contratação
    const resSol = await request(app.getHttpServer())
      .post('/solicitacoes')
      .set('Authorization', `Bearer ${tokenOrg}`)
      .send({
        eventoId,
        fornecedorId: perfilFornecedorId,
        servicoId: resServico.body.id,
        mensagem: 'Olá, gostaria de contratar',
      })
      .expect(201);
    solicitacaoId = resSol.body.id;

    const resProp = await request(app.getHttpServer())
      .post(`/solicitacoes/${solicitacaoId}/propostas`)
      .set('Authorization', `Bearer ${tokenForn}`)
      .send({
        valor: 5000,
        descricao: 'Proposta Completa',
        validaAte: dataValidadeProposta,
      })
      .expect(201);

    const resContratacao = await request(app.getHttpServer())
      .post(`/propostas/${resProp.body.id}/aceitar`)
      .set('Authorization', `Bearer ${tokenOrg}`)
      .expect(200);
    contratacaoId = resContratacao.body.id;

    await request(app.getHttpServer())
      .post(`/contratacoes/${contratacaoId}/pagar-sinal`)
      .set('Authorization', `Bearer ${tokenOrg}`)
      .send({ forma: 'PIX' })
      .expect(200);

    // 9. Envia mensagem do fornecedor no chat da solicitação
    const resMsg = await request(app.getHttpServer())
      .post(`/solicitacoes/${solicitacaoId}/mensagens`)
      .set('Authorization', `Bearer ${tokenForn}`)
      .send({ texto: 'Combinado, nos vemos no evento!' })
      .expect(201);
    mensagemFornId = resMsg.body.id;

    // 10. Atualiza evento para o passado para permitir avaliação
    await prisma.evento.update({
      where: { id: eventoId },
      data: { data: new Date('2026-01-01T00:00:00.000Z') },
    });

    // 11. Organizador avalia fornecedor
    const resAv = await request(app.getHttpServer())
      .post(`/contratacoes/${contratacaoId}/avaliacoes`)
      .set('Authorization', `Bearer ${tokenOrg}`)
      .send({
        nota: 5,
        comentario: 'Serviço excelente e pontual!',
      })
      .expect(201);
    avaliacaoId = resAv.body.id;
  });

  describe('POST /denuncias - Regras de Alvo e Validações', () => {
    it('PERFIL_FORNECEDOR: denúncia aceita para fornecedor aprovado de outro usuário', async () => {
      const res = await request(app.getHttpServer())
        .post('/denuncias')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({
          alvo: 'PERFIL_FORNECEDOR',
          alvoId: perfilFornecedorId,
          motivo: 'SPAM',
          descricao: 'Mensagens repetidas',
        })
        .expect(201);

      expect(res.body.id).toBeDefined();
      expect(res.body.status).toBe('ABERTA');
      expect(res.body.alvo).toBe('PERFIL_FORNECEDOR');
    });

    it('PERFIL_FORNECEDOR: não pode denunciar a si mesmo (retorna 404)', async () => {
      await request(app.getHttpServer())
        .post('/denuncias')
        .set('Authorization', `Bearer ${tokenForn}`)
        .send({
          alvo: 'PERFIL_FORNECEDOR',
          alvoId: perfilFornecedorId,
          motivo: 'FRAUDE',
        })
        .expect(404);
    });

    it('AVALIACAO: denúncia aceita por outro usuário que não seja o autor', async () => {
      // Fornecedor denuncia a avaliação recebida
      const res = await request(app.getHttpServer())
        .post('/denuncias')
        .set('Authorization', `Bearer ${tokenForn}`)
        .send({
          alvo: 'AVALIACAO',
          alvoId: avaliacaoId,
          motivo: 'CONTEUDO_OFENSIVO',
        })
        .expect(201);

      expect(res.body.alvo).toBe('AVALIACAO');
      expect(res.body.status).toBe('ABERTA');
    });

    it('AVALIACAO: não pode denunciar a própria avaliação (retorna 404)', async () => {
      // Organizador é o autor da avaliação
      await request(app.getHttpServer())
        .post('/denuncias')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({
          alvo: 'AVALIACAO',
          alvoId: avaliacaoId,
          motivo: 'INFORMACAO_FALSA',
        })
        .expect(404);
    });

    it('MENSAGEM: participante pode denunciar mensagem enviada pelo outro', async () => {
      // Organizador denuncia mensagem enviada pelo fornecedor
      const res = await request(app.getHttpServer())
        .post('/denuncias')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({
          alvo: 'MENSAGEM',
          alvoId: mensagemFornId,
          motivo: 'CONTEUDO_OFENSIVO',
        })
        .expect(201);

      expect(res.body.alvo).toBe('MENSAGEM');
      expect(res.body.status).toBe('ABERTA');
    });

    it('MENSAGEM: autor não pode denunciar a própria mensagem (retorna 404)', async () => {
      // Fornecedor é o autor de mensagemFornId
      await request(app.getHttpServer())
        .post('/denuncias')
        .set('Authorization', `Bearer ${tokenForn}`)
        .send({
          alvo: 'MENSAGEM',
          alvoId: mensagemFornId,
          motivo: 'CONTEUDO_OFENSIVO',
        })
        .expect(404);
    });

    it('MENSAGEM: terceiro de conversa alheia recebe 404 ao tentar denunciar', async () => {
      await request(app.getHttpServer())
        .post('/denuncias')
        .set('Authorization', `Bearer ${tokenOrgTerceiro}`)
        .send({
          alvo: 'MENSAGEM',
          alvoId: mensagemFornId,
          motivo: 'SPAM',
        })
        .expect(404);
    });

    it('Alvo duplicado: mesma pessoa com denúncia ABERTA para o mesmo alvo responde 409', async () => {
      // Primeira denúncia
      await request(app.getHttpServer())
        .post('/denuncias')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({
          alvo: 'PERFIL_FORNECEDOR',
          alvoId: perfilFornecedorId,
          motivo: 'SPAM',
        })
        .expect(201);

      // Segunda denúncia para o mesmo alvo pelo mesmo denunciante
      await request(app.getHttpServer())
        .post('/denuncias')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({
          alvo: 'PERFIL_FORNECEDOR',
          alvoId: perfilFornecedorId,
          motivo: 'FRAUDE',
        })
        .expect(409);
    });

    it('GET /denuncias/minhas lista as próprias denúncias sem detalhes sensíveis do alvo', async () => {
      await request(app.getHttpServer())
        .post('/denuncias')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({
          alvo: 'PERFIL_FORNECEDOR',
          alvoId: perfilFornecedorId,
          motivo: 'FRAUDE',
          descricao: 'Descrição teste',
        })
        .expect(201);

      const resMinhas = await request(app.getHttpServer())
        .get('/denuncias/minhas')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(200);

      expect(resMinhas.body.dados).toHaveLength(1);
      expect(resMinhas.body.dados[0].alvo).toBe('PERFIL_FORNECEDOR');
      expect(resMinhas.body.dados[0].motivo).toBe('FRAUDE');
      expect((resMinhas.body.dados[0] as any).alvoId).toBeUndefined();
    });
  });

  describe('Moderação e Decisões (Admin)', () => {
    it('Não-admin recebe 403 em todos os endpoints de moderação', async () => {
      await request(app.getHttpServer())
        .get('/admin/denuncias')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(403);

      await request(app.getHttpServer())
        .get('/admin/resumo')
        .set('Authorization', `Bearer ${tokenForn}`)
        .expect(403);

      await request(app.getHttpServer())
        .post(`/admin/denuncias/00000000-0000-0000-0000-000000000000/decidir`)
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({ acao: 'ARQUIVAR', decisao: 'Rejeitado' })
        .expect(403);

      await request(app.getHttpServer())
        .post(`/admin/moderacao/avaliacoes/00000000-0000-0000-0000-000000000000/restaurar`)
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(403);
    });

    it('GET /admin/denuncias lista com resumo do alvo e contagem de denúncias abertas', async () => {
      // Organizador 1 e Organizador 2 denunciam o mesmo fornecedor
      await request(app.getHttpServer())
        .post('/denuncias')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({
          alvo: 'PERFIL_FORNECEDOR',
          alvoId: perfilFornecedorId,
          motivo: 'SPAM',
        })
        .expect(201);

      await request(app.getHttpServer())
        .post('/denuncias')
        .set('Authorization', `Bearer ${tokenOrgTerceiro}`)
        .send({
          alvo: 'PERFIL_FORNECEDOR',
          alvoId: perfilFornecedorId,
          motivo: 'FRAUDE',
        })
        .expect(201);

      const resAdmin = await request(app.getHttpServer())
        .get('/admin/denuncias?status=ABERTA')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(resAdmin.body.dados).toHaveLength(2);
      expect(resAdmin.body.dados[0].totalDenunciasAbertasDoAlvo).toBe(2);
      expect(resAdmin.body.dados[0].resumoAlvo.nomeComercial).toBe('Buffet Real');
    });

    it('Admin decide OCULTAR em Avaliação: fecha todas as denúncias abertas do alvo, avaliação sai da média e restauração volta ao normal', async () => {
      // 1. Verifica nota no marketplace antes de ocultar
      const resMarketplaceAntes = await request(app.getHttpServer())
        .get(`/fornecedores/${perfilFornecedorId}`)
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(200);
      expect(resMarketplaceAntes.body.totalAvaliacoes).toBe(1);
      expect(resMarketplaceAntes.body.notaMedia).toBe(5);

      // 2. Cria denúncia da avaliação
      const resD = await request(app.getHttpServer())
        .post('/denuncias')
        .set('Authorization', `Bearer ${tokenForn}`)
        .send({
          alvo: 'AVALIACAO',
          alvoId: avaliacaoId,
          motivo: 'CONTEUDO_OFENSIVO',
        })
        .expect(201);

      // 3. Admin decide OCULTAR
      await request(app.getHttpServer())
        .post(`/admin/denuncias/${resD.body.id}/decidir`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({
          acao: 'OCULTAR',
          decisao: 'Comentário calunioso confirmado',
        })
        .expect(200);

      // Tentar decidir novamente responde 409
      await request(app.getHttpServer())
        .post(`/admin/denuncias/${resD.body.id}/decidir`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({
          acao: 'ARQUIVAR',
          decisao: 'Tentativa duplicada',
        })
        .expect(409);

      // 4. Avaliação oculta some da listagem de avaliações do fornecedor
      const resAvs = await request(app.getHttpServer())
        .get(`/fornecedores/${perfilFornecedorId}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(200);
      expect(resAvs.body.dados).toHaveLength(0);

      // 5. Avaliação oculta sai da média no marketplace
      const resMarketplaceOculta = await request(app.getHttpServer())
        .get(`/fornecedores/${perfilFornecedorId}`)
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(200);
      expect(resMarketplaceOculta.body.totalAvaliacoes).toBe(0);
      expect(resMarketplaceOculta.body.notaMedia).toBeNull();

      // 6. Admin restaura avaliação
      await request(app.getHttpServer())
        .post(`/admin/moderacao/avaliacoes/${avaliacaoId}/restaurar`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      // 7. Avaliação volta ao normal
      const resMarketplaceRestaurada = await request(app.getHttpServer())
        .get(`/fornecedores/${perfilFornecedorId}`)
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(200);
      expect(resMarketplaceRestaurada.body.totalAvaliacoes).toBe(1);
      expect(resMarketplaceRestaurada.body.notaMedia).toBe(5);
    });

    it('Admin decide OCULTAR em Mensagem: volta com texto null e ocultada: true no histórico do chat', async () => {
      // 1. Cria denúncia da mensagem
      const resD = await request(app.getHttpServer())
        .post('/denuncias')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({
          alvo: 'MENSAGEM',
          alvoId: mensagemFornId,
          motivo: 'CONTEUDO_OFENSIVO',
        })
        .expect(201);

      // 2. Admin decide OCULTAR
      await request(app.getHttpServer())
        .post(`/admin/denuncias/${resD.body.id}/decidir`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({
          acao: 'OCULTAR',
          decisao: 'Mensagem contém dados indevidos',
        })
        .expect(200);

      // 3. Consulta histórico do chat: mensagem oculta volta com texto: null e ocultada: true
      const resChat = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(200);

      const msgOculta = resChat.body.dados.find((m: any) => m.id === mensagemFornId);
      expect(msgOculta).toBeDefined();
      expect(msgOculta.texto).toBeNull();
      expect(msgOculta.ocultada).toBe(true);

      // 4. Admin restaura mensagem
      await request(app.getHttpServer())
        .post(`/admin/moderacao/mensagens/${mensagemFornId}/restaurar`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      const resChatRestaurada = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}/mensagens`)
        .set('Authorization', `Bearer ${tokenOrg}`)
        .expect(200);

      const msgRestaurada = resChatRestaurada.body.dados.find((m: any) => m.id === mensagemFornId);
      expect(msgRestaurada.texto).toBe('Combinado, nos vemos no evento!');
      expect(msgRestaurada.ocultada).toBe(false);
    });

    it('Admin decide SUSPENDER_FORNECEDOR: suspende fornecedor e gera notificação FORNECEDOR_SUSPENSO', async () => {
      const resD = await request(app.getHttpServer())
        .post('/denuncias')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({
          alvo: 'PERFIL_FORNECEDOR',
          alvoId: perfilFornecedorId,
          motivo: 'FRAUDE',
        })
        .expect(201);

      await request(app.getHttpServer())
        .post(`/admin/denuncias/${resD.body.id}/decidir`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({
          acao: 'SUSPENDER_FORNECEDOR',
          decisao: 'Suspensão aplicada por fraude',
        })
        .expect(200);

      // Perfil do fornecedor está suspenso
      const perfilAtualizado = await prisma.perfilFornecedor.findUnique({
        where: { id: perfilFornecedorId },
      });
      expect(perfilAtualizado?.statusAprovacao).toBe('SUSPENSO');
      expect(perfilAtualizado?.motivoStatus).toBe('Suspensão aplicada por fraude');

      // Fornecedor recebeu notificação FORNECEDOR_SUSPENSO
      const notif = await prisma.notificacao.findFirst({
        where: {
          usuarioId: usuarioFornId,
          tipo: 'FORNECEDOR_SUSPENSO',
        },
      });
      expect(notif).toBeDefined();
    });

    it('GET /admin/resumo retorna métricas agregadas', async () => {
      const res = await request(app.getHttpServer())
        .get('/admin/resumo')
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      expect(res.body.usuariosPorPerfil).toBeDefined();
      expect(res.body.usuariosPorPerfil.ORGANIZADOR).toBeGreaterThanOrEqual(2);
      expect(res.body.usuariosPorPerfil.ADMIN).toBeGreaterThanOrEqual(1);
      expect(res.body.fornecedoresPorStatus).toBeDefined();
      expect(typeof res.body.eventosAtivos).toBe('number');
      expect(typeof res.body.contratacoesAtivas).toBe('number');
      expect(typeof res.body.denunciasAbertas).toBe('number');
    });
  });
  describe('Auditoria da moderação', () => {
    it('decisões e restaurações entram na auditoria com o admin como ator; suspensão leva o adminId', async () => {
      const denunciar = (alvo: string, alvoId: string, token: string) =>
        request(app.getHttpServer()).post('/denuncias').set('Authorization', `Bearer ${token}`).send({ alvo, alvoId, motivo: 'FRAUDE' }).expect(201);

      const dAval = await denunciar('AVALIACAO', avaliacaoId, tokenForn);
      await request(app.getHttpServer())
        .post(`/admin/denuncias/${dAval.body.id}/decidir`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ acao: 'OCULTAR', decisao: 'Comentário ofensivo' })
        .expect(200);
      await request(app.getHttpServer()).post(`/admin/moderacao/avaliacoes/${avaliacaoId}/restaurar`).set('Authorization', `Bearer ${tokenAdmin}`).expect(200);

      const dPerfil = await denunciar('PERFIL_FORNECEDOR', perfilFornecedorId, tokenOrg);
      await request(app.getHttpServer())
        .post(`/admin/denuncias/${dPerfil.body.id}/decidir`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ acao: 'SUSPENDER_FORNECEDOR', decisao: 'Fraude confirmada' })
        .expect(200);

      const decididas = await prisma.registroAuditoria.findMany({ where: { acao: 'ADMIN_DENUNCIA_DECIDIDA' }, orderBy: { criadoEm: 'asc' } });
      expect(decididas).toHaveLength(2);
      expect(decididas[0]).toMatchObject({ atorId: usuarioAdminId, alvoTipo: 'denuncia', alvoId: dAval.body.id });
      expect(decididas[0].detalhes).toMatchObject({ acaoModeracao: 'OCULTAR', alvo: 'AVALIACAO', status: 'PROCEDENTE' });
      expect(decididas[1].detalhes).toMatchObject({ acaoModeracao: 'SUSPENDER_FORNECEDOR', alvo: 'PERFIL_FORNECEDOR' });
      expect(JSON.stringify(decididas)).not.toContain('Fraude confirmada'); // o texto da decisão não vai para a auditoria

      const restauradas = await prisma.registroAuditoria.findMany({ where: { acao: 'ADMIN_MODERACAO_RESTAURADA' } });
      expect(restauradas).toHaveLength(1);
      expect(restauradas[0]).toMatchObject({ atorId: usuarioAdminId, alvoTipo: 'avaliacao', alvoId: avaliacaoId });

      const suspensoes = await prisma.registroAuditoria.findMany({ where: { acao: 'ADMIN_FORNECEDOR_SUSPENSO' } });
      expect(suspensoes).toHaveLength(1);
      expect(suspensoes[0]).toMatchObject({ atorId: usuarioAdminId, alvoId: perfilFornecedorId });
    });
  });
});
