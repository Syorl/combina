import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';

describe('Notificações (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let tokenOrgA: string;
  let tokenOrgB: string;
  let tokenFornF: string;
  let tokenAdmin: string;

  let fornecedorFPerfilId: string;
  let fornecedorFUsuarioId: string;
  let orgAUsuarioId: string;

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
    // 1. Organizador A
    const resOrgA = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Carlos Organizador',
      email: 'carlos.org@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });
    tokenOrgA = resOrgA.body.accessToken;
    orgAUsuarioId = resOrgA.body.usuario.id;

    // 2. Organizador B
    const resOrgB = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Outro Organizador',
      email: 'outro.org@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });
    tokenOrgB = resOrgB.body.accessToken;

    // 3. Fornecedor F
    const resFornF = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Fernanda Fornecedora',
      email: 'fernanda.forn@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'FORNECEDOR',
        aceiteTermosVersao: '1.0',
      });
    tokenFornF = resFornF.body.accessToken;
    fornecedorFUsuarioId = resFornF.body.usuario.id;

    // 4. Admin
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

    // Perfil do fornecedor F
    const resPerfilF = await request(app.getHttpServer())
      .put('/fornecedores/meu-perfil')
      .set('Authorization', `Bearer ${tokenFornF}`)
      .send({
        nomeComercial: 'Buffet Festas',
        descricao: 'Buffet completo',
        municipioId: 3509502,
      });
    fornecedorFPerfilId = resPerfilF.body.id;
  });

  describe('Notificações de Moderação de Fornecedor (Admin)', () => {
    it('FORNECEDOR_APROVADO: Admin aprova fornecedor -> notificação gerada para o fornecedor', async () => {
      await request(app.getHttpServer())
        .post(`/admin/fornecedores/${fornecedorFPerfilId}/aprovar`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      const resNotif = await request(app.getHttpServer())
        .get('/notificacoes')
        .set('Authorization', `Bearer ${tokenFornF}`)
        .expect(200);

      expect(resNotif.body.dados).toHaveLength(1);
      const n = resNotif.body.dados[0];
      expect(n.tipo).toBe('FORNECEDOR_APROVADO');
      expect(n.link).toBe('/fornecedor/perfil');
      expect(n.lidaEm).toBeNull();
    });

    it('FORNECEDOR_REJEITADO: Admin rejeita fornecedor com motivo -> notificação com motivo gerada', async () => {
      await request(app.getHttpServer())
        .post(`/admin/fornecedores/${fornecedorFPerfilId}/rejeitar`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ motivo: 'Documentação incompleta' })
        .expect(200);

      const resNotif = await request(app.getHttpServer())
        .get('/notificacoes')
        .set('Authorization', `Bearer ${tokenFornF}`)
        .expect(200);

      expect(resNotif.body.dados).toHaveLength(1);
      const n = resNotif.body.dados[0];
      expect(n.tipo).toBe('FORNECEDOR_REJEITADO');
      expect(n.mensagem).toContain('Documentação incompleta');
    });

    it('FORNECEDOR_SUSPENSO: Admin suspende fornecedor com motivo -> notificação com motivo gerada', async () => {
      // Primeiro aprova
      await request(app.getHttpServer())
        .post(`/admin/fornecedores/${fornecedorFPerfilId}/aprovar`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);

      // Depois suspende
      await request(app.getHttpServer())
        .post(`/admin/fornecedores/${fornecedorFPerfilId}/suspender`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({ motivo: 'Múltiplas denúncias de descumprimento' })
        .expect(200);

      const resNotif = await request(app.getHttpServer())
        .get('/notificacoes')
        .set('Authorization', `Bearer ${tokenFornF}`)
        .expect(200);

      expect(resNotif.body.dados).toHaveLength(2);
      expect(resNotif.body.dados[0].tipo).toBe('FORNECEDOR_SUSPENSO');
      expect(resNotif.body.dados[0].mensagem).toContain('Múltiplas denúncias de descumprimento');
    });
  });

  describe('Notificações no Fluxo de Solicitações e Propostas', () => {
    beforeEach(async () => {
      // Aprova fornecedor para que ele receba solicitações
      await request(app.getHttpServer())
        .post(`/admin/fornecedores/${fornecedorFPerfilId}/aprovar`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);
      // Limpa notificações geradas no beforeEach
      await prisma.notificacao.deleteMany();
    });

    it('SOLICITACAO_RECEBIDA: Org cria solicitação -> fornecedor é notificado', async () => {
      const resEvento = await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          nome: 'Casamento Carlos',
          data: new Date(Date.now() + 15 * 24 * 3600 * 1000).toISOString(),
          municipioId: 3509502,
        })
        .expect(201);

      const resSol = await request(app.getHttpServer())
        .post('/solicitacoes')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          eventoId: resEvento.body.id,
          fornecedorId: fornecedorFPerfilId,
          mensagem: 'Quero buffet',
        })
        .expect(201);

      const resNotif = await request(app.getHttpServer())
        .get('/notificacoes')
        .set('Authorization', `Bearer ${tokenFornF}`)
        .expect(200);

      expect(resNotif.body.dados).toHaveLength(1);
      const n = resNotif.body.dados[0];
      expect(n.tipo).toBe('SOLICITACAO_RECEBIDA');
      expect(n.mensagem).toContain('Casamento Carlos');
      expect(n.link).toBe(`/fornecedor/solicitacoes/${resSol.body.id}`);
    });

    it('SOLICITACAO_CANCELADA: Org cancela solicitação -> fornecedor é notificado', async () => {
      const resEvento = await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          nome: 'Festa de Aniversário',
          data: new Date(Date.now() + 15 * 24 * 3600 * 1000).toISOString(),
          municipioId: 3509502,
        })
        .expect(201);

      const resSol = await request(app.getHttpServer())
        .post('/solicitacoes')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          eventoId: resEvento.body.id,
          fornecedorId: fornecedorFPerfilId,
          mensagem: 'Quero buffet',
        })
        .expect(201);

      await request(app.getHttpServer())
        .post(`/solicitacoes/${resSol.body.id}/cancelar`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      const resNotif = await request(app.getHttpServer())
        .get('/notificacoes')
        .set('Authorization', `Bearer ${tokenFornF}`)
        .expect(200);

      // Deve ter 2 notificações: SOLICITACAO_RECEBIDA e SOLICITACAO_CANCELADA
      expect(resNotif.body.dados).toHaveLength(2);
      expect(resNotif.body.dados[0].tipo).toBe('SOLICITACAO_CANCELADA');
      expect(resNotif.body.dados[0].mensagem).toContain('Festa de Aniversário');
    });

    it('SOLICITACAO_RECUSADA: Fornecedor recusa solicitação -> organizador é notificado', async () => {
      const resEvento = await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          nome: 'Formatura',
          data: new Date(Date.now() + 15 * 24 * 3600 * 1000).toISOString(),
          municipioId: 3509502,
        })
        .expect(201);

      const resSol = await request(app.getHttpServer())
        .post('/solicitacoes')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          eventoId: resEvento.body.id,
          fornecedorId: fornecedorFPerfilId,
          mensagem: 'Quero buffet',
        })
        .expect(201);

      await request(app.getHttpServer())
        .post(`/solicitacoes/${resSol.body.id}/recusar`)
        .set('Authorization', `Bearer ${tokenFornF}`)
        .send({ motivo: 'Sem data disponível' })
        .expect(200);

      const resNotif = await request(app.getHttpServer())
        .get('/notificacoes')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      expect(resNotif.body.dados).toHaveLength(1);
      const n = resNotif.body.dados[0];
      expect(n.tipo).toBe('SOLICITACAO_RECUSADA');
      expect(n.mensagem).toContain('Formatura');
      expect(n.mensagem).toContain('Sem data disponível');
    });

    it('PROPOSTA_RECEBIDA e PROPOSTA_RECUSADA: envio e recusa de proposta geram notificações', async () => {
      const dataEvento = new Date(Date.now() + 15 * 24 * 3600 * 1000);
      const resEvento = await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          nome: 'Bodas de Prata',
          data: dataEvento.toISOString(),
          municipioId: 3509502,
        })
        .expect(201);

      const resSol = await request(app.getHttpServer())
        .post('/solicitacoes')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          eventoId: resEvento.body.id,
          fornecedorId: fornecedorFPerfilId,
          mensagem: 'Orçamento buffet',
        })
        .expect(201);

      // Fornecedor envia proposta
      const resProp = await request(app.getHttpServer())
        .post(`/solicitacoes/${resSol.body.id}/propostas`)
        .set('Authorization', `Bearer ${tokenFornF}`)
        .send({
          valor: 2500,
          descricao: 'Menu Completo',
          validaAte: new Date(dataEvento.getTime() - 24 * 3600 * 1000).toISOString(),
        })
        .expect(201);

      // Org recebe PROPOSTA_RECEBIDA
      const notifOrg = await request(app.getHttpServer())
        .get('/notificacoes')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);
      expect(notifOrg.body.dados).toHaveLength(1);
      expect(notifOrg.body.dados[0].tipo).toBe('PROPOSTA_RECEBIDA');
      expect(notifOrg.body.dados[0].mensagem).toContain('Bodas de Prata');

      // Org recusa proposta
      await request(app.getHttpServer())
        .post(`/propostas/${resProp.body.id}/recusar`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      // Fornecedor recebe PROPOSTA_RECUSADA
      const notifForn = await request(app.getHttpServer())
        .get('/notificacoes')
        .set('Authorization', `Bearer ${tokenFornF}`)
        .expect(200);
      const nRecusada = notifForn.body.dados.find((n: any) => n.tipo === 'PROPOSTA_RECUSADA');
      expect(nRecusada).toBeDefined();
      expect(nRecusada.mensagem).toContain('Bodas de Prata');
    });

    it('PROPOSTA_ACEITA: aceite gera notificação para o fornecedor', async () => {
      const dataEvento = new Date(Date.now() + 15 * 24 * 3600 * 1000);
      const resEvento = await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          nome: 'Festa de Fim de Ano',
          data: dataEvento.toISOString(),
          municipioId: 3509502,
        })
        .expect(201);

      const resSol = await request(app.getHttpServer())
        .post('/solicitacoes')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          eventoId: resEvento.body.id,
          fornecedorId: fornecedorFPerfilId,
          mensagem: 'Buffet',
        })
        .expect(201);

      const resProp = await request(app.getHttpServer())
        .post(`/solicitacoes/${resSol.body.id}/propostas`)
        .set('Authorization', `Bearer ${tokenFornF}`)
        .send({
          valor: 3000,
          descricao: 'Menu Executivo',
          validaAte: new Date(dataEvento.getTime() - 24 * 3600 * 1000).toISOString(),
        })
        .expect(201);

      await request(app.getHttpServer())
        .post(`/propostas/${resProp.body.id}/aceitar`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      const notifForn = await request(app.getHttpServer())
        .get('/notificacoes')
        .set('Authorization', `Bearer ${tokenFornF}`)
        .expect(200);

      const nAceita = notifForn.body.dados.find((n: any) => n.tipo === 'PROPOSTA_ACEITA');
      expect(nAceita).toBeDefined();
      expect(nAceita.mensagem).toContain('Festa de Fim de Ano');
    });
  });

  describe('Notificações de Cancelamento de Contratação', () => {
    beforeEach(async () => {
      await request(app.getHttpServer())
        .post(`/admin/fornecedores/${fornecedorFPerfilId}/aprovar`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .expect(200);
      await prisma.notificacao.deleteMany();
    });

    async function contratarEvento() {
      const dataEvento = new Date(Date.now() + 15 * 24 * 3600 * 1000);
      const resEvento = await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          nome: 'Evento Especial',
          data: dataEvento.toISOString(),
          municipioId: 3509502,
        })
        .expect(201);

      const resSol = await request(app.getHttpServer())
        .post('/solicitacoes')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          eventoId: resEvento.body.id,
          fornecedorId: fornecedorFPerfilId,
          mensagem: 'Buffet',
        })
        .expect(201);

      const resProp = await request(app.getHttpServer())
        .post(`/solicitacoes/${resSol.body.id}/propostas`)
        .set('Authorization', `Bearer ${tokenFornF}`)
        .send({
          valor: 2000,
          descricao: 'Menu Completo',
          validaAte: new Date(dataEvento.getTime() - 24 * 3600 * 1000).toISOString(),
        })
        .expect(201);

      const resAceite = await request(app.getHttpServer())
        .post(`/propostas/${resProp.body.id}/aceitar`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      await request(app.getHttpServer())
        .post(`/contratacoes/${resAceite.body.id}/pagar-sinal`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ forma: 'PIX' })
        .expect(200);

      const resSaldo = await request(app.getHttpServer())
        .post(`/contratacoes/${resAceite.body.id}/pagar-saldo`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ forma: 'PIX' })
        .expect(200);

      await prisma.notificacao.deleteMany();
      return resSaldo.body;
    }

    it('Fornecedor cancela -> organizador recebe CONTRATACAO_CANCELADA com valor do reembolso', async () => {
      const contratacao = await contratarEvento();

      await request(app.getHttpServer())
        .post(`/contratacoes/${contratacao.id}/cancelar`)
        .set('Authorization', `Bearer ${tokenFornF}`)
        .send({ motivo: 'Imprevisto grave' })
        .expect(200);

      const resNotif = await request(app.getHttpServer())
        .get('/notificacoes')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      const n = resNotif.body.dados.find((x: any) => x.tipo === 'CONTRATACAO_CANCELADA');
      expect(n).toBeDefined();
      expect(n.mensagem).toContain('Reembolso: R$ 2000.00');
    });

    it('Organizador cancela -> fornecedor recebe CONTRATACAO_CANCELADA', async () => {
      const contratacao = await contratarEvento();

      await request(app.getHttpServer())
        .post(`/contratacoes/${contratacao.id}/cancelar`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ motivo: 'Cancelado pelo cliente' })
        .expect(200);

      const resNotif = await request(app.getHttpServer())
        .get('/notificacoes')
        .set('Authorization', `Bearer ${tokenFornF}`)
        .expect(200);

      expect(resNotif.body.dados).toHaveLength(1);
      const n = resNotif.body.dados[0];
      expect(n.tipo).toBe('CONTRATACAO_CANCELADA');
      expect(n.mensagem).toContain('cancelada pelo organizador');
    });
  });

  describe('Endpoints de Notificações, Contagem e Marcar como Lida', () => {
    let notifA1Id: string;
    let notifA2Id: string;

    beforeEach(async () => {
      // Cria 2 notificações para Org A e 1 para Org B
      const n1 = await prisma.notificacao.create({
        data: {
          usuarioId: orgAUsuarioId,
          tipo: 'PROPOSTA_RECEBIDA',
          titulo: 'Proposta 1',
          mensagem: 'Mensagem 1',
          link: '/organizador/solicitacoes/1',
        },
      });
      notifA1Id = n1.id;

      const n2 = await prisma.notificacao.create({
        data: {
          usuarioId: orgAUsuarioId,
          tipo: 'PROPOSTA_RECEBIDA',
          titulo: 'Proposta 2',
          mensagem: 'Mensagem 2',
          link: '/organizador/solicitacoes/2',
        },
      });
      notifA2Id = n2.id;

      const userB = await prisma.usuario.findUniqueOrThrow({ where: { email: 'outro.org@teste.com' } });
      await prisma.notificacao.create({
        data: {
          usuarioId: userB.id,
          tipo: 'SOLICITACAO_RECEBIDA',
          titulo: 'Notif B',
          mensagem: 'Mensagem B',
          link: '/organizador/solicitacoes/3',
        },
      });
    });

    it('GET /notificacoes/contagem retorna quantidade correta de não lidas', async () => {
      const res = await request(app.getHttpServer())
        .get('/notificacoes/contagem')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      expect(res.body).toEqual({ naoLidas: 2 });
    });

    it('GET /notificacoes lista apenas as do próprio usuário', async () => {
      const res = await request(app.getHttpServer())
        .get('/notificacoes')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      expect(res.body.total).toBe(2);
      expect(res.body.dados).toHaveLength(2);
      expect(res.body.dados.map((d: any) => d.id)).toEqual(
        expect.arrayContaining([notifA1Id, notifA2Id]),
      );
    });

    it('POST /notificacoes/:id/lida de outro usuário responde 404', async () => {
      await request(app.getHttpServer())
        .post(`/notificacoes/${notifA1Id}/lida`)
        .set('Authorization', `Bearer ${tokenOrgB}`)
        .expect(404);
    });

    it('POST /notificacoes/:id/lida marca como lida e decrementa a contagem', async () => {
      await request(app.getHttpServer())
        .post(`/notificacoes/${notifA1Id}/lida`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(204);

      const resContagem = await request(app.getHttpServer())
        .get('/notificacoes/contagem')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      expect(resContagem.body).toEqual({ naoLidas: 1 });

      // Chamada repetida responde 204 sem alterar
      await request(app.getHttpServer())
        .post(`/notificacoes/${notifA1Id}/lida`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(204);

      // Filtro naoLidas=true retorna apenas a que falta ler
      const resFiltro = await request(app.getHttpServer())
        .get('/notificacoes?naoLidas=true')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      expect(resFiltro.body.total).toBe(1);
      expect(resFiltro.body.dados[0].id).toBe(notifA2Id);
    });

    it('POST /notificacoes/lidas marca todas como lidas e contagem zera', async () => {
      await request(app.getHttpServer())
        .post('/notificacoes/lidas')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(204);

      const resContagem = await request(app.getHttpServer())
        .get('/notificacoes/contagem')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      expect(resContagem.body).toEqual({ naoLidas: 0 });
    });
  });
});
