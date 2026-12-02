import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';

describe('Cancelamentos e Avaliações (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let tokenOrgA: string;
  let tokenOrgB: string;
  let tokenFornF: string;
  let tokenAdmin: string;

  let fornecedorFPerfilId: string;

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

    // 2. Organizador B (terceiro)
    const resOrgB = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Outro Organizador',
      email: 'outro.org@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });
    tokenOrgB = resOrgB.body.accessToken;

    // 3. Fornecedor F (aprovado)
    const resFornF = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Fernanda Fornecedora',
      email: 'fernanda.forn@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'FORNECEDOR',
        aceiteTermosVersao: '1.0',
      });
    tokenFornF = resFornF.body.accessToken;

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

    // Perfil do fornecedor
    const resPerfilF = await request(app.getHttpServer())
      .put('/fornecedores/meu-perfil')
      .set('Authorization', `Bearer ${tokenFornF}`)
      .send({
        nomeComercial: 'Buffet Delícia',
        descricao: 'Buffet e bebidas requintadas',
        municipioId: 3509502,
      });
    fornecedorFPerfilId = resPerfilF.body.id;

    // Aprova fornecedor
    await request(app.getHttpServer())
      .post(`/admin/fornecedores/${fornecedorFPerfilId}/aprovar`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .expect(200);
  });

  async function contratar(dataEvento: Date, valor: number = 2000) {
    const resEvento = await request(app.getHttpServer())
      .post('/eventos')
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .send({
        nome: 'Casamento Teste',
        data: dataEvento.toISOString(),
        municipioId: 3509502,
      })
      .expect(201);
    const eventoId = resEvento.body.id;

    const resSol = await request(app.getHttpServer())
      .post('/solicitacoes')
      .set('Authorization', `Bearer ${tokenOrgA}`)
      .send({
        eventoId,
        fornecedorId: fornecedorFPerfilId,
        mensagem: 'Orçamento buffet',
      })
      .expect(201);
    const solicitacaoId = resSol.body.id;

    const dataValidade = new Date(dataEvento.getTime() - 3600 * 1000).toISOString();
    const resProp = await request(app.getHttpServer())
      .post(`/solicitacoes/${solicitacaoId}/propostas`)
      .set('Authorization', `Bearer ${tokenFornF}`)
      .send({
        valor,
        descricao: 'Menu Completo',
        validaAte: dataValidade,
      })
      .expect(201);
    const propostaId = resProp.body.id;

    const resAceite = await request(app.getHttpServer())
      .post(`/propostas/${propostaId}/aceitar`)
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

    return {
      eventoId,
      solicitacaoId,
      propostaId,
      contratacao: resSaldo.body,
    };
  }

  describe('Cancelamento e Reembolso', () => {
    it('Organizador cancela com mais de 7 dias antes do evento -> 100% de reembolso', async () => {
      const dataEvento = new Date(Date.now() + 10 * 24 * 3600 * 1000); // 10 dias
      const { contratacao } = await contratar(dataEvento, 1000);

      const res = await request(app.getHttpServer())
        .post(`/contratacoes/${contratacao.id}/cancelar`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ motivo: 'Cancelamento com antecedência' })
        .expect(200);

      expect(res.body.status).toBe('CANCELADA');
      expect(res.body.canceladoPor).toBe('ORGANIZADOR');
      expect(res.body.motivoCancelamento).toBe('Cancelamento com antecedência');
      expect(res.body.canceladaEm).toBeDefined();

      const reembolso = res.body.pagamentos.find((p: any) => p.tipo === 'REEMBOLSO');
      expect(reembolso).toBeDefined();
      expect(Number(reembolso.valor)).toBe(1000);
      expect(reembolso.status).toBe('PAGO');
      expect(reembolso.modo).toBe('SIMULADO');
    });

    it('Organizador cancela com menos de 7 dias antes do evento -> 50% de reembolso com arredondamento meio para cima (100.01 -> 50.01)', async () => {
      const dataEvento = new Date(Date.now() + 5 * 24 * 3600 * 1000); // 5 dias
      const { contratacao } = await contratar(dataEvento, 100.01);

      const res = await request(app.getHttpServer())
        .post(`/contratacoes/${contratacao.id}/cancelar`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ motivo: 'Cancelamento em cima da hora' })
        .expect(200);

      expect(res.body.status).toBe('CANCELADA');
      const reembolso = res.body.pagamentos.find((p: any) => p.tipo === 'REEMBOLSO');
      expect(reembolso).toBeDefined();
      expect(Number(reembolso.valor)).toBe(50.01);
    });

    it('Fornecedor cancela -> sempre 100% de reembolso ao organizador', async () => {
      const dataEvento = new Date(Date.now() + 3 * 24 * 3600 * 1000); // 3 dias (menos de 7)
      const { contratacao } = await contratar(dataEvento, 500);

      const res = await request(app.getHttpServer())
        .post(`/contratacoes/${contratacao.id}/cancelar`)
        .set('Authorization', `Bearer ${tokenFornF}`)
        .send({ motivo: 'Problemas de agenda do fornecedor' })
        .expect(200);

      expect(res.body.status).toBe('CANCELADA');
      expect(res.body.canceladoPor).toBe('FORNECEDOR');
      const reembolso = res.body.pagamentos.find((p: any) => p.tipo === 'REEMBOLSO');
      expect(reembolso).toBeDefined();
      expect(Number(reembolso.valor)).toBe(500);
    });

    it('Terceiro não relacionado tenta cancelar -> responde 404', async () => {
      const dataEvento = new Date(Date.now() + 10 * 24 * 3600 * 1000);
      const { contratacao } = await contratar(dataEvento, 1000);

      await request(app.getHttpServer())
        .post(`/contratacoes/${contratacao.id}/cancelar`)
        .set('Authorization', `Bearer ${tokenOrgB}`)
        .send({ motivo: 'Tentativa indevida' })
        .expect(404);
    });

    it('Não pode cancelar contratação após a data do evento (lança 400)', async () => {
      const dataEvento = new Date(Date.now() + 2 * 24 * 3600 * 1000);
      const { contratacao, eventoId } = await contratar(dataEvento, 1000);

      // Altera a data do evento para o passado direto no banco via Prisma
      await prisma.evento.update({
        where: { id: eventoId },
        data: { data: new Date(Date.now() - 3600 * 1000) },
      });

      await request(app.getHttpServer())
        .post(`/contratacoes/${contratacao.id}/cancelar`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ motivo: 'Tarde demais' })
        .expect(400);
    });

    it('Cancelamento duplo simultâneo gera um reembolso só (concorrência -> 409)', async () => {
      const dataEvento = new Date(Date.now() + 10 * 24 * 3600 * 1000);
      const { contratacao } = await contratar(dataEvento, 1000);

      const [res1, res2] = await Promise.all([
        request(app.getHttpServer())
          .post(`/contratacoes/${contratacao.id}/cancelar`)
          .set('Authorization', `Bearer ${tokenOrgA}`)
          .send({ motivo: 'Cancelamento concorrente 1' }),
        request(app.getHttpServer())
          .post(`/contratacoes/${contratacao.id}/cancelar`)
          .set('Authorization', `Bearer ${tokenOrgA}`)
          .send({ motivo: 'Cancelamento concorrente 2' }),
      ]);

      const statuses = [res1.status, res2.status].sort();
      expect(statuses).toEqual([200, 409]);

      // Confere no banco que apenas um reembolso foi registrado
      const pagamentosReembolso = await prisma.pagamento.findMany({
        where: {
          contratacaoId: contratacao.id,
          tipo: 'REEMBOLSO',
        },
      });
      expect(pagamentosReembolso).toHaveLength(1);
    });

    it('POST /eventos/:id/cancelar recusa com 409 se o evento tiver contratação ATIVA', async () => {
      const dataEvento = new Date(Date.now() + 10 * 24 * 3600 * 1000);
      const { eventoId } = await contratar(dataEvento, 1000);

      const res = await request(app.getHttpServer())
        .post(`/eventos/${eventoId}/cancelar`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(409);

      expect(res.body.message).toContain('Cancele as contratações antes');
    });
  });

  describe('Avaliações', () => {
    it('Avaliação antes da data do evento -> 400', async () => {
      const dataEvento = new Date(Date.now() + 5 * 24 * 3600 * 1000);
      const { contratacao } = await contratar(dataEvento, 1000);

      await request(app.getHttpServer())
        .post(`/contratacoes/${contratacao.id}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ nota: 5, comentario: 'Muito bom!' })
        .expect(400);
    });

    it('Avaliação depois da data do evento (alterada via Prisma) -> 201', async () => {
      const dataEvento = new Date(Date.now() + 5 * 24 * 3600 * 1000);
      const { contratacao, eventoId } = await contratar(dataEvento, 1000);

      // Mutação direta da data do evento no banco para ontem
      await prisma.evento.update({
        where: { id: eventoId },
        data: { data: new Date(Date.now() - 24 * 3600 * 1000) },
      });

      const res = await request(app.getHttpServer())
        .post(`/contratacoes/${contratacao.id}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ nota: 5, comentario: 'Excelente serviço e pontualidade!' })
        .expect(201);

      expect(res.body.nota).toBe(5);
      expect(res.body.autor).toBe('ORGANIZADOR');
      expect(res.body.comentario).toBe('Excelente serviço e pontualidade!');
    });

    it('Avaliação repetida pelo mesmo lado -> 409', async () => {
      const dataEvento = new Date(Date.now() + 5 * 24 * 3600 * 1000);
      const { contratacao, eventoId } = await contratar(dataEvento, 1000);

      await prisma.evento.update({
        where: { id: eventoId },
        data: { data: new Date(Date.now() - 24 * 3600 * 1000) },
      });

      await request(app.getHttpServer())
        .post(`/contratacoes/${contratacao.id}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ nota: 5 })
        .expect(201);

      await request(app.getHttpServer())
        .post(`/contratacoes/${contratacao.id}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ nota: 4 })
        .expect(409);
    });

    it('Avaliação em contratação cancelada -> 400', async () => {
      const dataEvento = new Date(Date.now() + 5 * 24 * 3600 * 1000);
      const { contratacao, eventoId } = await contratar(dataEvento, 1000);

      // Cancela a contratação
      await request(app.getHttpServer())
        .post(`/contratacoes/${contratacao.id}/cancelar`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ motivo: 'Cancelamento prévio' })
        .expect(200);

      // Move data para o passado
      await prisma.evento.update({
        where: { id: eventoId },
        data: { data: new Date(Date.now() - 24 * 3600 * 1000) },
      });

      await request(app.getHttpServer())
        .post(`/contratacoes/${contratacao.id}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ nota: 5 })
        .expect(400);
    });

    it('Ambos os lados avaliam a mesma contratação com sucesso', async () => {
      const dataEvento = new Date(Date.now() + 5 * 24 * 3600 * 1000);
      const { contratacao, eventoId } = await contratar(dataEvento, 1000);

      await prisma.evento.update({
        where: { id: eventoId },
        data: { data: new Date(Date.now() - 24 * 3600 * 1000) },
      });

      // Org avalia Forn
      await request(app.getHttpServer())
        .post(`/contratacoes/${contratacao.id}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ nota: 5, comentario: 'Tudo perfeito' })
        .expect(201);

      // Forn avalia Org
      await request(app.getHttpServer())
        .post(`/contratacoes/${contratacao.id}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenFornF}`)
        .send({ nota: 4, comentario: 'Ótimo cliente' })
        .expect(201);

      // GET /contratacoes/:id inclui avaliações
      const resContratacao = await request(app.getHttpServer())
        .get(`/contratacoes/${contratacao.id}`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      expect(resContratacao.body.avaliacoes).toHaveLength(2);
    });

    it('GET /fornecedores/:id/avaliacoes retorna paginado com apenas primeiro nome do organizador', async () => {
      const dataEvento = new Date(Date.now() + 5 * 24 * 3600 * 1000);
      const { contratacao, eventoId } = await contratar(dataEvento, 1000);

      await prisma.evento.update({
        where: { id: eventoId },
        data: { data: new Date(Date.now() - 24 * 3600 * 1000) },
      });

      await request(app.getHttpServer())
        .post(`/contratacoes/${contratacao.id}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ nota: 5, comentario: 'Super recomendo' })
        .expect(201);

      const res = await request(app.getHttpServer())
        .get(`/fornecedores/${fornecedorFPerfilId}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      expect(res.body.dados).toHaveLength(1);
      expect(res.body.dados[0].nota).toBe(5);
      expect(res.body.dados[0].comentario).toBe('Super recomendo');
      expect(res.body.dados[0].organizador.primeiroNome).toBe('Carlos');
      expect((res.body.dados[0] as any).organizador.nome).toBeUndefined();
      expect((res.body.dados[0] as any).organizador.email).toBeUndefined();
    });
  });

  describe('Marketplace, Projeção Segura e Penalidades', () => {
    it('Marketplace exibe notaMedia, totalAvaliacoes e penalidade cancelamentosPeloFornecedor', async () => {
      // Cria contratação 1 e conclui com avaliação de 5 estrelas
      const dataEvento1 = new Date(Date.now() + 5 * 24 * 3600 * 1000);
      const c1 = await contratar(dataEvento1, 1000);
      await prisma.evento.update({
        where: { id: c1.eventoId },
        data: { data: new Date(Date.now() - 24 * 3600 * 1000) },
      });
      await request(app.getHttpServer())
        .post(`/contratacoes/${c1.contratacao.id}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ nota: 5 })
        .expect(201);

      // Cria contratação 2 e conclui com avaliação de 4 estrelas
      const dataEvento2 = new Date(Date.now() + 6 * 24 * 3600 * 1000);
      const c2 = await contratar(dataEvento2, 1000);
      await prisma.evento.update({
        where: { id: c2.eventoId },
        data: { data: new Date(Date.now() - 24 * 3600 * 1000) },
      });
      await request(app.getHttpServer())
        .post(`/contratacoes/${c2.contratacao.id}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ nota: 4 })
        .expect(201);

      // Cria contratação 3 que é cancelada pelo fornecedor (penalidade)
      const dataEvento3 = new Date(Date.now() + 7 * 24 * 3600 * 1000);
      const c3 = await contratar(dataEvento3, 1000);
      await request(app.getHttpServer())
        .post(`/contratacoes/${c3.contratacao.id}/cancelar`)
        .set('Authorization', `Bearer ${tokenFornF}`)
        .send({ motivo: 'Não posso comparecer' })
        .expect(200);

      // Consulta GET /fornecedores/:id
      const resForn = await request(app.getHttpServer())
        .get(`/fornecedores/${fornecedorFPerfilId}`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      expect(resForn.body.totalAvaliacoes).toBe(2);
      expect(resForn.body.notaMedia).toBe(4.5); // (5 + 4) / 2 = 4.5
      expect(resForn.body.cancelamentosPeloFornecedor).toBe(1);

      // Consulta GET /fornecedores (listagem de marketplace)
      const resLista = await request(app.getHttpServer())
        .get('/fornecedores')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      const item = resLista.body.dados.find((f: any) => f.id === fornecedorFPerfilId);
      expect(item).toBeDefined();
      expect(item.totalAvaliacoes).toBe(2);
      expect(item.notaMedia).toBe(4.5);
      expect(item.cancelamentosPeloFornecedor).toBe(1);
    });

    it('Fornecedor visualizando GET /solicitacoes/:id vê organizador.notaMedia e organizador.totalAvaliacoes', async () => {
      // Org A já recebeu uma avaliação de um fornecedor em evento anterior
      const dataEventoAnterior = new Date(Date.now() + 5 * 24 * 3600 * 1000);
      const cAnterior = await contratar(dataEventoAnterior, 1000);
      await prisma.evento.update({
        where: { id: cAnterior.eventoId },
        data: { data: new Date(Date.now() - 24 * 3600 * 1000) },
      });
      // Fornecedor avalia o organizador com nota 5
      await request(app.getHttpServer())
        .post(`/contratacoes/${cAnterior.contratacao.id}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenFornF}`)
        .send({ nota: 5 })
        .expect(201);

      // Nova solicitação de Org A para Forn F
      const resEventoNovo = await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          nome: 'Festa de Aniversário',
          data: new Date(Date.now() + 20 * 24 * 3600 * 1000).toISOString(),
          municipioId: 3509502,
        })
        .expect(201);

      const resSolNova = await request(app.getHttpServer())
        .post('/solicitacoes')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          eventoId: resEventoNovo.body.id,
          fornecedorId: fornecedorFPerfilId,
          mensagem: 'Quero bolo e doces',
        })
        .expect(201);

      // Fornecedor busca solicitação
      const resBuscaForn = await request(app.getHttpServer())
        .get(`/solicitacoes/${resSolNova.body.id}`)
        .set('Authorization', `Bearer ${tokenFornF}`)
        .expect(200);

      // Com menos de 3 avaliações a nota fica escondida ("Novo no Combina"), regra da f11-01/f11-06.
      expect(resBuscaForn.body.evento.organizador.notaMedia).toBeNull();
      expect(resBuscaForn.body.evento.organizador.totalAvaliacoes).toBe(1);
    });

    it('Organizador visualizando GET /solicitacoes/:id e /solicitacoes/enviadas tem projeção segura (sem usuarioId nem motivoStatus)', async () => {
      const dataEvento = new Date(Date.now() + 10 * 24 * 3600 * 1000);
      const { solicitacaoId } = await contratar(dataEvento, 1000);

      // GET /solicitacoes/:id pelo organizador
      const resPorId = await request(app.getHttpServer())
        .get(`/solicitacoes/${solicitacaoId}`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      expect(resPorId.body.perfilFornecedor).toBeDefined();
      expect(resPorId.body.perfilFornecedor.id).toBe(fornecedorFPerfilId);
      expect(resPorId.body.perfilFornecedor.nomeComercial).toBe('Buffet Delícia');
      expect(resPorId.body.perfilFornecedor.cidade).toBe('Campinas');
      expect(resPorId.body.perfilFornecedor.uf).toBe('SP');
      expect(resPorId.body.perfilFornecedor.usuarioId).toBeUndefined();
      expect(resPorId.body.perfilFornecedor.motivoStatus).toBeUndefined();
      expect(resPorId.body.perfilFornecedor.statusAprovacao).toBeUndefined();

      // GET /solicitacoes/enviadas pelo organizador
      const resEnviadas = await request(app.getHttpServer())
        .get('/solicitacoes/enviadas')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .expect(200);

      const itemEnviado = resEnviadas.body.dados.find((s: any) => s.id === solicitacaoId);
      expect(itemEnviado).toBeDefined();
      expect(itemEnviado.perfilFornecedor.usuarioId).toBeUndefined();
      expect(itemEnviado.perfilFornecedor.motivoStatus).toBeUndefined();
      expect(itemEnviado.perfilFornecedor.statusAprovacao).toBeUndefined();
    });
  });
});
