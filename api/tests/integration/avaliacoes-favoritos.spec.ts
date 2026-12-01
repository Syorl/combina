import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { AvaliacoesService } from '../../src/modules/avaliacoes/service/avaliacoes.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';

describe('Avaliações 5 Critérios, Double-Blind, Favoritos e Comparador (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let avaliacoesService: AvaliacoesService;

  let tokenOrgA: string;
  let tokenOrgB: string;
  let tokenForn: string;

  let usuarioOrgAId: string;
  let usuarioOrgBId: string;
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
    avaliacoesService = app.get(AvaliacoesService);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  beforeEach(async () => {
    // 1. Cadastrar Organizador A
    const resOrgA = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Mariana Organizadora',
      email: 'mariana.org@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });
    tokenOrgA = resOrgA.body.accessToken;
    usuarioOrgAId = resOrgA.body.usuario.id;

    // 2. Cadastrar Organizador B
    const resOrgB = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Bruno Organizador',
      email: 'bruno.org@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });
    tokenOrgB = resOrgB.body.accessToken;
    usuarioOrgBId = resOrgB.body.usuario.id;

    // 3. Cadastrar Fornecedor
    const resForn = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Fabio Fornecedor',
      email: 'fabio.forn@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'FORNECEDOR',
        aceiteTermosVersao: '1.0',
      });
    tokenForn = resForn.body.accessToken;
    usuarioFornId = resForn.body.usuario.id;

    // Criar perfil de fornecedor APROVADO em Salvador (2927408)
    const perfil = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: usuarioFornId,
        nomeComercial: 'Buffet Delícias da Bahia',
        descricao: 'Buffet completo para casamentos e eventos corporativos.',
        municipioId: 2927408,
        cidade: 'Salvador',
        uf: 'BA',
        raioAtendimentoKm: 50,
        statusAprovacao: 'APROVADO',
        servicos: {
          create: {
            categoria: 'BUFFET',
            titulo: 'Buffet Premium',
            descricao: 'Cardápio gourmet completo',
            precoBase: 3500.0,
            ativo: true,
          },
        },
      },
    });
    perfilFornId = perfil.id;
  });

  describe('1. GET /localidades/:codigoIbge', () => {
    it('deve retornar dados do município por código IBGE', async () => {
      const res = await request(app.getHttpServer()).get('/localidades/2927408');
      expect(res.status).toBe(200);
      expect(res.body).toEqual(
        expect.objectContaining({
          codigoIbge: 2927408,
          nome: 'Salvador',
          uf: 'BA',
          capital: true,
          latitude: expect.any(Number),
          longitude: expect.any(Number),
        }),
      );
    });

    it('deve retornar 404 para código IBGE inexistente', async () => {
      const res = await request(app.getHttpServer()).get('/localidades/9999999');
      expect(res.status).toBe(404);
    });
  });

  describe('2. Favoritos (Organizador)', () => {
    let eventoOrgAId: string;

    beforeEach(async () => {
      const resEvt = await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          nome: 'Casamento Mariana e João',
          data: new Date(Date.now() + 60 * 24 * 3600 * 1000).toISOString(),
          municipioId: 2927408,
          convidadosEstimados: 150,
        });
      eventoOrgAId = resEvt.body.id;
    });

    it('organizador pode favoritar fornecedor aprovado (idempotente)', async () => {
      // 1ª vez: favoritar
      const res1 = await request(app.getHttpServer())
        .post(`/favoritos/${perfilFornId}`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ eventoId: eventoOrgAId });
      expect([200, 201]).toContain(res1.status);
      expect(res1.body.perfilFornecedorId).toBe(perfilFornId);

      // 2ª vez: idempotente, não dá erro nem duplica
      const res2 = await request(app.getHttpServer())
        .post(`/favoritos/${perfilFornId}`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({ eventoId: eventoOrgAId });
      expect([200, 201]).toContain(res2.status);
      expect(res2.body.id).toBe(res1.body.id);

      // Listar favoritos de Org A
      const resLista = await request(app.getHttpServer())
        .get('/favoritos')
        .set('Authorization', `Bearer ${tokenOrgA}`);
      expect(resLista.status).toBe(200);
      expect(resLista.body.total).toBe(1);
      expect(resLista.body.dados[0].fornecedor.id).toBe(perfilFornId);
      expect(resLista.body.dados[0].fornecedor.nomeComercial).toBe('Buffet Delícias da Bahia');

      // Favoritos de outro organizador (Org B) -> isolamento (vazio)
      const resListaOrgB = await request(app.getHttpServer())
        .get('/favoritos')
        .set('Authorization', `Bearer ${tokenOrgB}`);
      expect(resListaOrgB.status).toBe(200);
      expect(resListaOrgB.body.total).toBe(0);

      // Remover favorito
      const resDelete = await request(app.getHttpServer())
        .delete(`/favoritos/${perfilFornId}`)
        .set('Authorization', `Bearer ${tokenOrgA}`);
      expect(resDelete.status).toBe(204);

      // Remover novamente é idempotente
      const resDelete2 = await request(app.getHttpServer())
        .delete(`/favoritos/${perfilFornId}`)
        .set('Authorization', `Bearer ${tokenOrgA}`);
      expect(resDelete2.status).toBe(204);

      // Agora lista vazia
      const resListaVazia = await request(app.getHttpServer())
        .get('/favoritos')
        .set('Authorization', `Bearer ${tokenOrgA}`);
      expect(resListaVazia.body.total).toBe(0);
    });

    it('lista de favoritos devolve o bairro como texto (não "[object Object]") e não expõe o usuário do fornecedor', async () => {
      const mun = await prisma.municipio.findFirstOrThrow();
      const bairro = await prisma.bairro.create({ data: { municipioId: mun.codigoIbge, nome: 'Pituba', nomeBusca: 'pituba', latitude: -12.99, longitude: -38.46 } });
      await prisma.perfilFornecedor.update({ where: { id: perfilFornId }, data: { bairroId: bairro.id } });
      await request(app.getHttpServer()).post(`/favoritos/${perfilFornId}`).set('Authorization', `Bearer ${tokenOrgA}`).send({ eventoId: eventoOrgAId });

      const res = await request(app.getHttpServer()).get('/favoritos').set('Authorization', `Bearer ${tokenOrgA}`).expect(200);
      expect(res.body.dados[0].fornecedor.bairro).toBe('Pituba');
      expect(res.body.dados[0].fornecedor).not.toHaveProperty('usuarioId');
    });

    it('rejeita favoritar fornecedor inexistente com 404', async () => {
      const res = await request(app.getHttpServer())
        .post('/favoritos/00000000-0000-0000-0000-000000000000')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send();
      expect(res.status).toBe(404);
    });
  });

  describe('3. Comparar Propostas', () => {
    let eventoId: string;
    let solicitacao1Id: string;
    let solicitacao2Id: string;
    let proposta1Id: string;
    let proposta2Id: string;

    beforeEach(async () => {
      // Criar evento para Org A
      const dataFutura = new Date(Date.now() + 60 * 24 * 3600 * 1000);
      const resEvt = await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          nome: 'Casamento Comparação',
          data: dataFutura.toISOString(),
          municipioId: 2927408,
          convidadosEstimados: 200,
        });
      eventoId = resEvt.body.id;

      // Criar fornecedor 2
      const resForn2 = await request(app.getHttpServer()).post('/auth/cadastro').send({
        nome: 'Gilberto Fornecedor',
        email: 'gilberto.forn@teste.com',
        senha: 'SenhaSegura123!',
        perfil: 'FORNECEDOR',
        aceiteTermosVersao: '1.0',
      });
      const perfil2 = await prisma.perfilFornecedor.create({
        data: {
          usuarioId: resForn2.body.usuario.id,
          nomeComercial: 'Buffet Tropical',
          descricao: 'Buffet regional refinado',
          municipioId: 2927408,
          cidade: 'Salvador',
          uf: 'BA',
          statusAprovacao: 'APROVADO',
        },
      });

      // Criar 2 solicitações
      const sol1 = await prisma.solicitacao.create({
        data: {
          eventoId,
          perfilFornecedorId: perfilFornId,
          mensagem: 'Gostaria de uma proposta para 200 convidados',
        },
      });
      solicitacao1Id = sol1.id;

      const sol2 = await prisma.solicitacao.create({
        data: {
          eventoId,
          perfilFornecedorId: perfil2.id,
          mensagem: 'Gostaria de uma proposta alternativa',
        },
      });
      solicitacao2Id = sol2.id;

      // Criar 2 propostas ENVIADAS
      const p1 = await prisma.proposta.create({
        data: {
          solicitacaoId: solicitacao1Id,
          valor: 5000,
          percentualSinal: 40,
          valorSinal: 2000,
          saldoRestante: 3000,
          descricao: 'Entradas finas\nPrato principal\nBebidas inclusas',
          validaAte: dataFutura,
          status: 'ENVIADA',
        },
      });
      proposta1Id = p1.id;

      const p2 = await prisma.proposta.create({
        data: {
          solicitacaoId: solicitacao2Id,
          valor: 6500,
          percentualSinal: 50,
          valorSinal: 3250,
          saldoRestante: 3250,
          descricao: 'Ilha gastronômica\nSobremesas variadas',
          validaAte: dataFutura,
          status: 'ENVIADA',
        },
      });
      proposta2Id = p2.id;
    });

    it('deve comparar 2 propostas enviadas do mesmo evento com sucesso', async () => {
      const res = await request(app.getHttpServer())
        .get(`/eventos/${eventoId}/propostas/comparar?ids=${proposta1Id},${proposta2Id}`)
        .set('Authorization', `Bearer ${tokenOrgA}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body).toHaveLength(2);

      const prop1 = res.body.find((p: any) => p.id === proposta1Id);
      expect(prop1).toBeDefined();
      expect(prop1.valorTotal).toBe('5000.00');
      expect(prop1.percentualSinal).toBe(40);
      expect(prop1.valorSinal).toBe('2000.00');
      expect(prop1.saldoRestante).toBe('3000.00');
      expect(prop1.itensInclusos).toEqual(expect.arrayContaining(['Entradas finas', 'Prato principal']));
      expect(prop1.fornecedor.nomeComercial).toBe('Buffet Delícias da Bahia');
      expect(prop1.fornecedor.disponibilidadeNaData).toBe('Livre');
      expect(prop1.politicaCancelamento).toBeDefined();
    });

    it('deve retornar 404 se tentar comparar propostas de outro evento', async () => {
      // Criar outro evento de Org A
      const outroEvt = await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          nome: 'Outro Evento',
          data: new Date(Date.now() + 70 * 24 * 3600 * 1000).toISOString(),
          municipioId: 2927408,
          convidadosEstimados: 50,
        });

      // Tentar comparar as propostas do evento 1 através do ID do outro evento -> 404
      const res = await request(app.getHttpServer())
        .get(`/eventos/${outroEvt.body.id}/propostas/comparar?ids=${proposta1Id},${proposta2Id}`)
        .set('Authorization', `Bearer ${tokenOrgA}`);

      expect(res.status).toBe(404);
    });

    it('deve retornar 404 se organizador não for o dono do evento', async () => {
      const res = await request(app.getHttpServer())
        .get(`/eventos/${eventoId}/propostas/comparar?ids=${proposta1Id},${proposta2Id}`)
        .set('Authorization', `Bearer ${tokenOrgB}`);

      expect(res.status).toBe(404);
    });
  });

  describe('4. Avaliações 5 Critérios Double-Blind, Revelação e Selo de Excelência', () => {
    let eventoPassadoId: string;
    let contratacaoId: string;

    beforeEach(async () => {
      // Criar evento já ocorrido (ontem) diretamente no banco
      const dataPassada = new Date(Date.now() - 24 * 3600 * 1000);
      const evt = await prisma.evento.create({
        data: {
          organizadorId: usuarioOrgAId,
          nome: 'Bodas de Ouro',
          data: dataPassada,
          municipioId: 2927408,
          cidade: 'Salvador',
          uf: 'BA',
          convidadosEstimados: 80,
          status: 'ATIVO',
        },
      });
      eventoPassadoId = evt.id;

      // Criar solicitação e proposta aceita
      const sol = await prisma.solicitacao.create({
        data: {
          eventoId: eventoPassadoId,
          perfilFornecedorId: perfilFornId,
          mensagem: 'Serviço para bodas',
        },
      });

      const prop = await prisma.proposta.create({
        data: {
          solicitacaoId: sol.id,
          valor: 4000,
          percentualSinal: 40,
          valorSinal: 1600,
          saldoRestante: 2400,
          descricao: 'Buffet especial',
          validaAte: dataPassada,
          status: 'ACEITA',
        },
      });

      // Contratação ativa
      const cont = await prisma.contratacao.create({
        data: {
          propostaId: prop.id,
          eventoId: eventoPassadoId,
          perfilFornecedorId: perfilFornId,
          valor: 4000,
          percentualSinal: 40,
          valorSinal: 1600,
          saldoRestante: 2400,
          status: 'ATIVA',
        },
      });
      contratacaoId = cont.id;
    });

    it('primeira avaliação fica oculta para o público e para a outra parte; revela quando os dois avaliam', async () => {
      // 1. Organizador avalia com 5 critérios:
      // qualidade: 5, pontualidade: 4, comunicacao: 5, cumpriuProposta: 5, custoBeneficio: 4 -> média = 4.6
      const resAvalOrg = await request(app.getHttpServer())
        .post(`/contratacoes/${contratacaoId}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          qualidade: 5,
          pontualidade: 4,
          comunicacao: 5,
          cumpriuProposta: 5,
          custoBeneficio: 4,
          comentario: 'Serviço impecável!',
        });

      expect(resAvalOrg.status).toBe(201);
      expect(Number(resAvalOrg.body.nota)).toBe(4.6);
      expect(resAvalOrg.body.revelada).toBe(false);
      expect(resAvalOrg.body.ocultaAte).toBeDefined();

      const avaliacaoOrgId = resAvalOrg.body.id;

      // 2. Consulta pública às avaliações do fornecedor: DEVE ESTAR OCULTA (total = 0)
      const resPublica = await request(app.getHttpServer())
        .get(`/fornecedores/${perfilFornId}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenOrgB}`);
      expect(resPublica.body.total).toBe(0);
      expect(resPublica.body.dados).toHaveLength(0);

      // 3. Fornecedor consultando as avaliações da contratação: DEVE ESTAR OCULTA
      const resContratacaoForn = await request(app.getHttpServer())
        .get(`/contratacoes/${contratacaoId}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenForn}`);
      expect(resContratacaoForn.body).toHaveLength(0);

      // 4. Organizador consultando a contratação: vê sua própria avaliação
      const resContratacaoOrg = await request(app.getHttpServer())
        .get(`/contratacoes/${contratacaoId}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenOrgA}`);
      expect(resContratacaoOrg.body).toHaveLength(1);
      expect(resContratacaoOrg.body[0].id).toBe(avaliacaoOrgId);

      // 5. Segunda avaliação: Fornecedor avalia o organizador
      const resAvalForn = await request(app.getHttpServer())
        .post(`/contratacoes/${contratacaoId}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .send({
          qualidade: 5,
          pontualidade: 5,
          comunicacao: 5,
          cumpriuProposta: 5,
          custoBeneficio: 5,
          comentario: 'Organizador excelente!',
        });

      expect(resAvalForn.status).toBe(201);
      expect(resAvalForn.body.revelada).toBe(true);

      // 6. Agora ambas estão reveladas e a avaliação do organizador aparece publicamente!
      const resPublicaRevelada = await request(app.getHttpServer())
        .get(`/fornecedores/${perfilFornId}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenOrgB}`);
      expect(resPublicaRevelada.body.total).toBe(1);
      expect(resPublicaRevelada.body.dados[0].id).toBe(avaliacaoOrgId);
      expect(resPublicaRevelada.body.dados[0].nota).toBe(4.6);
      expect(resPublicaRevelada.body.dados[0].qualidade).toBe(5);
      expect(resPublicaRevelada.body.dados[0].comentario).toBe('Serviço impecável!');

      // Indicadores calculados no servidor
      expect(resPublicaRevelada.body.indicadores).toBeDefined();
      expect(resPublicaRevelada.body.indicadores.notaMedia).toBe(4.6);
      expect(resPublicaRevelada.body.indicadores.totalAvaliacoes).toBe(1);
      expect(resPublicaRevelada.body.indicadores.percentualRecomendacao).toBe(100);
      expect(resPublicaRevelada.body.indicadores.mediasPorCriterio.qualidade).toBe(5);
      expect(resPublicaRevelada.body.indicadores.mediasPorCriterio.pontualidade).toBe(4);

      // 7. Resposta pública do fornecedor
      const resResposta = await request(app.getHttpServer())
        .post(`/avaliacoes/${avaliacaoOrgId}/resposta`)
        .set('Authorization', `Bearer ${tokenForn}`)
        .send({ resposta: 'Muito obrigado pela confiança! Foi um prazer atender.' });
      expect([200, 201]).toContain(resResposta.status);

      // Agora a resposta aparece na consulta pública
      const resComResposta = await request(app.getHttpServer())
        .get(`/fornecedores/${perfilFornId}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenOrgB}`);
      expect(resComResposta.body.dados[0].resposta).toBe(
        'Muito obrigado pela confiança! Foi um prazer atender.',
      );
      expect(resComResposta.body.dados[0].respondidaEm).toBeDefined();
    });

    it('avaliação oculta revela após 14 dias (simulação no banco pelo cron)', async () => {
      // Organizador avalia
      const resAval = await request(app.getHttpServer())
        .post(`/contratacoes/${contratacaoId}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenOrgA}`)
        .send({
          qualidade: 5,
          pontualidade: 5,
          comunicacao: 5,
          cumpriuProposta: 5,
          custoBeneficio: 5,
        });
      const avalId = resAval.body.id;
      expect(resAval.body.revelada).toBe(false);

      // Simular que já se passaram 14 dias atualizando ocultaAte no banco para o passado
      await prisma.avaliacao.update({
        where: { id: avalId },
        data: {
          ocultaAte: new Date(Date.now() - 1000 * 3600), // 1 hora atrás
        },
      });

      // Disparar o cron de revelação
      const reveladas = await avaliacoesService.revelarAvaliacoesExpiradas();
      expect(reveladas).toBe(1);

      // Verificar que agora está revelada no banco e publicamente visível
      const avalBanco = await prisma.avaliacao.findUnique({ where: { id: avalId } });
      expect(avalBanco?.revelada).toBe(true);
      expect(avalBanco?.reveladaEm).toBeDefined();

      const resPub = await request(app.getHttpServer())
        .get(`/fornecedores/${perfilFornId}/avaliacoes`)
        .set('Authorization', `Bearer ${tokenOrgB}`);
      expect(resPub.body.total).toBe(1);
      expect(resPub.body.dados[0].id).toBe(avalId);
    });
  });
});
