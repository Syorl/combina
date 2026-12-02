import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { ContratacoesCronService } from '../../src/modules/contratacoes/service/contratacoes-cron.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';

describe('Data, Ocorrências e Substitutos (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let cronService: ContratacoesCronService;

  let tokenAdmin: string;
  let tokenOrg: string;
  let tokenOrgOutro: string;
  let tokenForn1: string;
  let tokenForn2: string;
  let tokenFornSub: string;

  let usuarioOrgId: string;
  let usuarioOrgOutroId: string;
  let usuarioForn1Id: string;
  let usuarioForn2Id: string;
  let usuarioFornSubId: string;

  let perfilForn1Id: string;
  let perfilForn2Id: string;
  let perfilFornSubId: string;

  // Fixa 12:00 UTC (09:00 em UTC-3) para evitar virada de dia entre UTC e fuso local à noite
  const dataMeioDiaUtc = (diasRelativos: number): Date => {
    const data = new Date();
    data.setUTCHours(12, 0, 0, 0);
    data.setUTCDate(data.getUTCDate() + diasRelativos);
    return data;
  };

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
    cronService = app.get(ContratacoesCronService);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  beforeEach(async () => {
    // 1. Cadastrar Admin diretamente no banco
    const emailAdmin = `admin_${Date.now()}@teste.com`;
    const senhaHashAdmin = await gerarHashSenha('SenhaAdminForte123!');
    await prisma.usuario.create({
      data: {
        nome: 'Admin Plataforma',
        email: emailAdmin,
        senhaHash: senhaHashAdmin,
        perfil: 'ADMIN',
      },
    });
    const resLoginAdmin = await request(app.getHttpServer()).post('/auth/login').send({
      email: emailAdmin,
      senha: 'SenhaAdminForte123!',
    });
    tokenAdmin = resLoginAdmin.body.accessToken;

    // 2. Cadastrar Organizador Principal
    const resOrg = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Juliana Organizadora',
      email: 'juliana.org@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });
    tokenOrg = resOrg.body.accessToken;
    usuarioOrgId = resOrg.body.usuario.id;

    // 3. Cadastrar Organizador Terceiro
    const resOrgOutro = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Carlos Terceiro',
      email: 'carlos.outro@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });
    tokenOrgOutro = resOrgOutro.body.accessToken;
    usuarioOrgOutroId = resOrgOutro.body.usuario.id;

    // 4. Cadastrar Fornecedor 1 (Buffet)
    const resForn1 = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Fornecedor 1 Som',
      email: 'forn1.som@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'FORNECEDOR',
        aceiteTermosVersao: '1.0',
      });
    tokenForn1 = resForn1.body.accessToken;
    usuarioForn1Id = resForn1.body.usuario.id;

    const p1 = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: usuarioForn1Id,
        nomeComercial: 'Som & Luz Pro',
        descricao: 'Equipamentos de áudio e iluminação profissional.',
        municipioId: 3550308, // São Paulo
        cidade: 'São Paulo',
        uf: 'SP',
        raioAtendimentoKm: 50,
        statusAprovacao: 'APROVADO',
        capacidadePorDia: 2,
      },
    });
    perfilForn1Id = p1.id;

    // 5. Cadastrar Fornecedor 2 (DJ)
    const resForn2 = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Fornecedor 2 DJ',
      email: 'forn2.dj@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'FORNECEDOR',
        aceiteTermosVersao: '1.0',
      });
    tokenForn2 = resForn2.body.accessToken;
    usuarioForn2Id = resForn2.body.usuario.id;

    const p2 = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: usuarioForn2Id,
        nomeComercial: 'DJ Alok Cover',
        descricao: 'DJ para festas e casamentos.',
        municipioId: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        raioAtendimentoKm: 50,
        statusAprovacao: 'APROVADO',
        capacidadePorDia: 1,
      },
    });
    perfilForn2Id = p2.id;

    // 6. Cadastrar Fornecedor Substituto (Buffet/Som)
    const resFornSub = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Fornecedor Substituto',
      email: 'forn.sub@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'FORNECEDOR',
        aceiteTermosVersao: '1.0',
      });
    tokenFornSub = resFornSub.body.accessToken;
    usuarioFornSubId = resFornSub.body.usuario.id;

    const pSub = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: usuarioFornSubId,
        nomeComercial: 'AudioMaster Brasil',
        descricao: 'Som e iluminação de alta fidelidade.',
        municipioId: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        raioAtendimentoKm: 60,
        statusAprovacao: 'APROVADO',
        capacidadePorDia: 3,
      },
    });
    perfilFornSubId = pSub.id;
  });

  describe('1. Mudar a data do evento com 2 fornecedores', () => {
    it('fluxo completo: propõe data, fornecedor 1 cobra custo extra, fornecedor 2 fica indisponível, confirma com aceite de custo e cancelamento', async () => {
      const dataOriginal = dataMeioDiaUtc(60);
      const dataOriginalStr = dataOriginal.toISOString();

      // Cria evento
      const resEvt = await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({
          nome: 'Festa de Aniversário 30 Anos',
          descricao: 'Grande festa com amigos',
          data: dataOriginalStr,
          municipioId: 3550308,
          endereco: 'Av Paulista, 1000',
          convidadosEstimados: 100,
        });
      expect(resEvt.status).toBe(201);
      const eventoId = resEvt.body.id;

      // Cria solicitação e proposta para Fornecedor 1
      const sol1 = await prisma.solicitacao.create({
        data: {
          eventoId,
          perfilFornecedorId: perfilForn1Id,
          mensagem: 'Gostaria de contratar som e luz',
          status: 'CONTRATADA',
        },
      });
      const prop1 = await prisma.proposta.create({
        data: {
          solicitacaoId: sol1.id,
          valor: 2000,
          percentualSinal: 40,
          valorSinal: 800,
          saldoRestante: 1200,
          descricao: 'Kit completo de som',
          validaAte: dataMeioDiaUtc(10),
          status: 'ACEITA',
        },
      });
      const cont1 = await prisma.contratacao.create({
        data: {
          propostaId: prop1.id,
          eventoId,
          perfilFornecedorId: perfilForn1Id,
          valor: 2000,
          percentualSinal: 40,
          valorSinal: 800,
          saldoRestante: 1200,
          status: 'ATIVA',
        },
      });

      // Cria solicitação e proposta para Fornecedor 2
      const sol2 = await prisma.solicitacao.create({
        data: {
          eventoId,
          perfilFornecedorId: perfilForn2Id,
          mensagem: 'Gostaria de contratar DJ',
          status: 'CONTRATADA',
        },
      });
      const prop2 = await prisma.proposta.create({
        data: {
          solicitacaoId: sol2.id,
          valor: 1500,
          percentualSinal: 40,
          valorSinal: 600,
          saldoRestante: 900,
          descricao: 'Show de DJ 5 horas',
          validaAte: dataMeioDiaUtc(10),
          status: 'ACEITA',
        },
      });
      const cont2 = await prisma.contratacao.create({
        data: {
          propostaId: prop2.id,
          eventoId,
          perfilFornecedorId: perfilForn2Id,
          valor: 1500,
          percentualSinal: 40,
          valorSinal: 600,
          saldoRestante: 900,
          status: 'ATIVA',
        },
      });

      // Bloqueia agendas iniciais
      await prisma.bloqueioAgenda.createMany({
        data: [
          {
            perfilFornecedorId: perfilForn1Id,
            dataInicio: new Date(new Date(dataOriginal).setHours(0, 0, 0, 0)),
            dataFim: new Date(new Date(dataOriginal).setHours(23, 59, 59, 999)),
            motivo: 'EVENTO_CONTRATADO',
          },
          {
            perfilFornecedorId: perfilForn2Id,
            dataInicio: new Date(new Date(dataOriginal).setHours(0, 0, 0, 0)),
            dataFim: new Date(new Date(dataOriginal).setHours(23, 59, 59, 999)),
            motivo: 'EVENTO_CONTRATADO',
          },
        ],
      });

      // 1. Organizador solicita alteração de data para 90 dias à frente
      const novaData = dataMeioDiaUtc(90);
      const resSolicitar = await request(app.getHttpServer())
        .post(`/eventos/${eventoId}/solicitar-alteracao-data`)
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({ novaData: novaData.toISOString() });

      expect(resSolicitar.status).toBe(201);
      expect(resSolicitar.body.status).toBe('PENDENTE');
      expect(resSolicitar.body.respostas).toHaveLength(2);

      const resp1Id = resSolicitar.body.respostas.find(
        (r: any) => r.contratacaoId === cont1.id,
      ).id;
      const resp2Id = resSolicitar.body.respostas.find(
        (r: any) => r.contratacaoId === cont2.id,
      ).id;

      // 2. Fornecedor 1 responde: DISPONIVEL_COM_CUSTO (+ R$ 350)
      const resResp1 = await request(app.getHttpServer())
        .post(`/fornecedores/pedidos-mudanca-data/${resp1Id}/responder`)
        .set('Authorization', `Bearer ${tokenForn1}`)
        .send({
          situacao: 'DISPONIVEL_COM_CUSTO',
          custoAdicional: 350,
          observacao: 'Taxa extra de logística na nova data',
        });
      expect(resResp1.status).toBe(200);
      expect(resResp1.body.situacao).toBe('DISPONIVEL_COM_CUSTO');
      expect(Number(resResp1.body.custoAdicional)).toBe(350);

      // 3. Fornecedor 2 responde: INDISPONIVEL
      const resResp2 = await request(app.getHttpServer())
        .post(`/fornecedores/pedidos-mudanca-data/${resp2Id}/responder`)
        .set('Authorization', `Bearer ${tokenForn2}`)
        .send({
          situacao: 'INDISPONIVEL',
          observacao: 'Já tenho outro casamento marcado nesta data',
        });
      expect(resResp2.status).toBe(200);
      expect(resResp2.body.situacao).toBe('INDISPONIVEL');

      // 4. Organizador tenta confirmar sem aceitar custos e sem cancelar indisponível -> erro 400
      const resConfirmaFalha = await request(app.getHttpServer())
        .post(`/eventos/${eventoId}/confirmar-alteracao-data`)
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({});
      expect(resConfirmaFalha.status).toBe(400);

      // 5. Organizador confirma com aceitaCustoExtra: true e cancelarIndisponiveis: true
      const resConfirmaOk = await request(app.getHttpServer())
        .post(`/eventos/${eventoId}/confirmar-alteracao-data`)
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({
          aceitaCustoExtra: true,
          cancelarIndisponiveis: true,
        });
      expect(resConfirmaOk.status).toBe(200);
      expect(resConfirmaOk.body.totalCustoExtra).toBe(350);

      // 6. Verificações no banco
      const eventoAtualizado = await prisma.evento.findUniqueOrThrow({
        where: { id: eventoId },
      });
      expect(new Date(eventoAtualizado.data!).toISOString()).toBe(novaData.toISOString());

      // Fornecedor 1: valor aumentou de 2000 para 2350 e saldo aumentou de 1200 para 1550
      const cont1Atualizada = await prisma.contratacao.findUniqueOrThrow({
        where: { id: cont1.id },
      });
      expect(Number(cont1Atualizada.valor)).toBe(2350);
      expect(Number(cont1Atualizada.saldoRestante)).toBe(1550);

      // Fornecedor 2: contratação cancelada sem multa
      const cont2Atualizada = await prisma.contratacao.findUniqueOrThrow({
        where: { id: cont2.id },
      });
      expect(cont2Atualizada.status).toBe('CANCELADA');
      expect(cont2Atualizada.canceladoPor).toBe('FORNECEDOR');

      // Bloqueio de agenda do Fornecedor 1 na nova data existe
      const bloqueiosForn1 = await prisma.bloqueioAgenda.findMany({
        where: { perfilFornecedorId: perfilForn1Id },
      });
      expect(bloqueiosForn1).toHaveLength(1);
      const dataInicioIso = new Date(bloqueiosForn1[0].dataInicio).toISOString().slice(0, 10);
      const novaDataIso = novaData.toISOString().slice(0, 10);
      expect(dataInicioIso).toBe(novaDataIso);

      // Bloqueio de agenda do Fornecedor 2 foi removido
      const bloqueiosForn2 = await prisma.bloqueioAgenda.findMany({
        where: { perfilFornecedorId: perfilForn2Id },
      });
      expect(bloqueiosForn2).toHaveLength(0);
    });
  });

  describe('2. Ocorrências com custódia e resolução da moderação', () => {
    it('abertura de ocorrência congela o repasse e moderação resolve com acordo parcial', async () => {
      // Evento realizado 2 dias atrás
      const dataPassada = dataMeioDiaUtc(-2);

      const evento = await prisma.evento.create({
        data: {
          organizadorId: usuarioOrgId,
          nome: 'Formatura Medicina',
          descricao: 'Baile de gala',
          data: dataPassada,
          municipioId: 3550308,
          cidade: 'São Paulo',
          uf: 'SP',
          status: 'ATIVO',
        },
      });

      const sol = await prisma.solicitacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfilForn1Id,
          mensagem: 'Iluminação cênica',
          status: 'CONTRATADA',
        },
      });

      const prop = await prisma.proposta.create({
        data: {
          solicitacaoId: sol.id,
          valor: 5000,
          percentualSinal: 40,
          valorSinal: 2000,
          saldoRestante: 3000,
          descricao: 'Iluminação completa',
          validaAte: new Date(),
          status: 'ACEITA',
        },
      });

      const cont = await prisma.contratacao.create({
        data: {
          propostaId: prop.id,
          eventoId: evento.id,
          perfilFornecedorId: perfilForn1Id,
          valor: 5000,
          percentualSinal: 40,
          valorSinal: 2000,
          saldoRestante: 0,
          status: 'ATIVA',
        },
      });

      // Registra pagamentos em custódia (R$ 2000 sinal + R$ 3000 saldo = R$ 5000 total)
      await prisma.pagamento.createMany({
        data: [
          {
            contratacaoId: cont.id,
            valor: 2000,
            tipo: 'SINAL',
            modo: 'SIMULADO',
            forma: 'PIX',
            status: 'EM_CUSTODIA',
          },
          {
            contratacaoId: cont.id,
            valor: 3000,
            tipo: 'SALDO',
            modo: 'SIMULADO',
            forma: 'CARTAO',
            status: 'EM_CUSTODIA',
          },
        ],
      });

      // Antes da ocorrência: temOcorrenciaAberta é false
      let temOcorrencia = await cronService.temOcorrenciaAberta(cont.id);
      expect(temOcorrencia).toBe(false);

      // 1. Organizador abre ocorrência dentro dos 7 dias
      const resAbertura = await request(app.getHttpServer())
        .post(`/contratacoes/${cont.id}/ocorrencias`)
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({
          tipo: 'SERVICO_INCOMPLETO',
          descricao: 'Metade dos canhões de luz pararam de funcionar na hora do baile.',
          evidenciasTexto: 'Fotos e vídeos do salão no escuro anexados.',
        });

      expect(resAbertura.status).toBe(201);
      expect(resAbertura.body.protocolo).toMatch(/^OC-\d{4}$/);
      expect(resAbertura.body.status).toBe('ABERTA');
      const ocorrenciaId = resAbertura.body.id;

      // Agora temOcorrenciaAberta é true (repasse congelado!)
      temOcorrencia = await cronService.temOcorrenciaAberta(cont.id);
      expect(temOcorrencia).toBe(true);

      // 2. Fornecedor envia sua resposta
      const resResposta = await request(app.getHttpServer())
        .post(`/ocorrencias/${ocorrenciaId}/resposta`)
        .set('Authorization', `Bearer ${tokenForn1}`)
        .send({
          resposta: 'Houve queda de energia na tomada do buffet, religamos 30 minutos depois.',
        });
      expect(resResposta.status).toBe(200);
      expect(resResposta.body.status).toBe('EM_ANALISE');

      // 3. Moderação decide: ACORDO_PARCIAL (30% reembolso ao organizador, 70% liberado ao fornecedor)
      const resDecisao = await request(app.getHttpServer())
        .post(`/admin/ocorrencias/${ocorrenciaId}/decidir`)
        .set('Authorization', `Bearer ${tokenAdmin}`)
        .send({
          decisao: 'ACORDO_PARCIAL',
          percentualReembolso: 30,
          justificativa: 'Comprovada interrupção parcial do serviço contratado por 30 minutos.',
        });

      expect(resDecisao.status).toBe(200);
      expect(resDecisao.body.status).toBe('RESOLVIDA');
      expect(Number(resDecisao.body.valorReembolso)).toBe(1500); // 30% de 5000
      expect(Number(resDecisao.body.valorLiberado)).toBe(3500); // 70% de 5000

      // Agora a ocorrência está RESOLVIDA -> repasse não está mais congelado por ela
      temOcorrencia = await cronService.temOcorrenciaAberta(cont.id);
      expect(temOcorrencia).toBe(false);

      // 4. Consulta linha do tempo (histórico)
      const resHistorico = await request(app.getHttpServer())
        .get(`/ocorrencias/${ocorrenciaId}`)
        .set('Authorization', `Bearer ${tokenOrg}`);
      expect(resHistorico.status).toBe(200);
      expect(resHistorico.body.historico).toHaveLength(3); // Abertura, Resposta, Decisão
    });
  });

  describe('3. Prazos e proteção contra terceiros (404)', () => {
    it('rejeita ocorrência antes do evento, após 7 dias e acessos indevidos com 404', async () => {
      // Evento futuro
      const dataFutura = dataMeioDiaUtc(5);
      const evtFuturo = await prisma.evento.create({
        data: {
          organizadorId: usuarioOrgId,
          nome: 'Casamento Futuro',
          descricao: 'Festa linda',
          data: dataFutura,
          municipioId: 3550308,
          cidade: 'São Paulo',
          uf: 'SP',
          status: 'ATIVO',
        },
      });

      const solFutura = await prisma.solicitacao.create({
        data: {
          eventoId: evtFuturo.id,
          perfilFornecedorId: perfilForn1Id,
          mensagem: 'Teste',
          status: 'CONTRATADA',
        },
      });

      const propFutura = await prisma.proposta.create({
        data: {
          solicitacaoId: solFutura.id,
          valor: 1000,
          percentualSinal: 40,
          valorSinal: 400,
          saldoRestante: 600,
          descricao: 'Teste',
          validaAte: new Date(),
          status: 'ACEITA',
        },
      });

      const contFutura = await prisma.contratacao.create({
        data: {
          propostaId: propFutura.id,
          eventoId: evtFuturo.id,
          perfilFornecedorId: perfilForn1Id,
          valor: 1000,
          percentualSinal: 40,
          valorSinal: 400,
          saldoRestante: 600,
          status: 'ATIVA',
        },
      });

      // 1. Tentar abrir antes do evento -> 400
      const resAntes = await request(app.getHttpServer())
        .post(`/contratacoes/${contFutura.id}/ocorrencias`)
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({
          tipo: 'OUTRO',
          descricao: 'Quero reclamar antes do evento acontecer',
        });
      expect(resAntes.status).toBe(400);

      // 2. Terceiro tentando abrir ocorrência -> 404
      const resTerceiroAbre = await request(app.getHttpServer())
        .post(`/contratacoes/${contFutura.id}/ocorrencias`)
        .set('Authorization', `Bearer ${tokenOrgOutro}`)
        .send({
          tipo: 'OUTRO',
          descricao: 'Sou intrometido e quero reclamar',
        });
      expect(resTerceiroAbre.status).toBe(404);

      // Evento de 10 dias atrás (fora do prazo de 7 dias)
      const dataMuitoAntiga = dataMeioDiaUtc(-10);
      await prisma.evento.update({
        where: { id: evtFuturo.id },
        data: { data: dataMuitoAntiga },
      });

      // 3. Tentar abrir após 7 dias -> 400
      const resApos7Dias = await request(app.getHttpServer())
        .post(`/contratacoes/${contFutura.id}/ocorrencias`)
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({
          tipo: 'OUTRO',
          descricao: 'Reclamando 10 dias depois',
        });
      expect(resApos7Dias.status).toBe(400);
    });
  });

  describe('4. Substitutos quando fornecedor cancela', () => {
    it('recomenda apenas fornecedores da mesma categoria, dentro do raio e com data livre na agenda', async () => {
      const dataEvento = dataMeioDiaUtc(45);

      const evento = await prisma.evento.create({
        data: {
          organizadorId: usuarioOrgId,
          nome: 'Casamento com Cancelamento',
          descricao: 'Evento para teste de substitutos',
          data: dataEvento,
          municipioId: 3550308, // São Paulo
          cidade: 'São Paulo',
          uf: 'SP',
          status: 'ATIVO',
        },
      });

      // Cria serviço de som no Fornecedor 1 e no Substituto
      const servicoOriginal = await prisma.servico.create({
        data: {
          perfilFornecedorId: perfilForn1Id,
          categoria: 'MUSICA',
          titulo: 'Banda Acústica',
          descricao: 'Voz e violão para cerimônia',
          precoBase: 3000,
          ativo: true,
        },
      });

      const sol = await prisma.solicitacao.create({
        data: {
          eventoId: evento.id,
          perfilFornecedorId: perfilForn1Id,
          servicoId: servicoOriginal.id,
          mensagem: 'Quero contratar a banda',
          status: 'RECUSADA',
        },
      });

      const prop = await prisma.proposta.create({
        data: {
          solicitacaoId: sol.id,
          valor: 3000,
          percentualSinal: 40,
          valorSinal: 1200,
          saldoRestante: 1800,
          descricao: 'Show acústico',
          validaAte: new Date(),
          status: 'RECUSADA',
        },
      });

      const contCancelada = await prisma.contratacao.create({
        data: {
          propostaId: prop.id,
          eventoId: evento.id,
          perfilFornecedorId: perfilForn1Id,
          valor: 3000,
          percentualSinal: 40,
          valorSinal: 1200,
          saldoRestante: 1800,
          status: 'CANCELADA',
          canceladoPor: 'FORNECEDOR',
          motivoCancelamento: 'Imprevisto de saúde',
        },
      });

      // Cadastra serviço compatível no Fornecedor Substituto
      await prisma.servico.create({
        data: {
          perfilFornecedorId: perfilFornSubId,
          categoria: 'MUSICA',
          titulo: 'Trio de Jazz e Acústico',
          descricao: 'Música instrumental e voz',
          precoBase: 3500,
          ativo: true,
        },
      });

      // Cadastra foto pública no fornecedor substituto
      await prisma.fotoPortfolio.create({
        data: {
          perfilFornecedorId: perfilFornSubId,
          arquivo: 'trio-jazz.jpg',
          miniatura: 'trio-jazz-thumb.jpg',
          largura: 1920,
          altura: 1080,
          descricaoAlt: 'Apresentação ao vivo do trio de jazz',
        },
      });

      // Cadastra Fornecedor Incompatível (categoria diferente: FOTOGRAFIA)
      const fornIncompativelUser = await prisma.usuario.create({
        data: {
          nome: 'Fotógrafo FotoArt',
          email: 'foto.art@teste.com',
          senhaHash: 'hash',
          perfil: 'FORNECEDOR',
        },
      });
      const perfilIncompativel = await prisma.perfilFornecedor.create({
        data: {
          usuarioId: fornIncompativelUser.id,
          nomeComercial: 'FotoArt Studio',
          descricao: 'Fotografia de casamento',
          municipioId: 3550308,
          cidade: 'São Paulo',
          uf: 'SP',
          statusAprovacao: 'APROVADO',
        },
      });
      await prisma.servico.create({
        data: {
          perfilFornecedorId: perfilIncompativel.id,
          categoria: 'FOTOGRAFIA',
          titulo: 'Ensaio fotográfico',
          descricao: 'Fotos do evento',
          precoBase: 2800,
          ativo: true,
        },
      });

      // 1. Busca substitutos
      const resSub = await request(app.getHttpServer())
        .get(`/contratacoes/${contCancelada.id}/substitutos`)
        .set('Authorization', `Bearer ${tokenOrg}`);

      expect(resSub.status).toBe(200);
      expect(Array.isArray(resSub.body)).toBe(true);

      // Deve encontrar o AudioMaster Brasil (perfilFornSubId), mas NÃO o de foto
      const encontradoSub = resSub.body.find((f: any) => f.id === perfilFornSubId);
      expect(encontradoSub).toBeDefined();
      expect(encontradoSub.diferencaPreco).toBe(500); // 3500 - 3000 = +500
      expect(encontradoSub.fotos).toHaveLength(1);

      const incompativelEncontrado = resSub.body.find((f: any) => f.id === perfilIncompativel.id);
      expect(incompativelEncontrado).toBeUndefined();

      // 2. Terceiro tentando ver substitutos -> 404
      const resTerceiroSub = await request(app.getHttpServer())
        .get(`/contratacoes/${contCancelada.id}/substitutos`)
        .set('Authorization', `Bearer ${tokenOrgOutro}`);
      expect(resTerceiroSub.status).toBe(404);

      // 3. Organizador dispara pedido urgente de proposta para o substituto
      const resPedir = await request(app.getHttpServer())
        .post(`/contratacoes/${contCancelada.id}/pedir-substitutos`)
        .set('Authorization', `Bearer ${tokenOrg}`)
        .send({
          fornecedorIds: [perfilFornSubId],
        });

      expect(resPedir.status).toBe(201);
      expect(resPedir.body.total).toBe(1);
      expect(resPedir.body.solicitacoes[0].mensagem).toContain('[PEDIDO URGENTE DE SUBSTITUIÇÃO]');
    });
  });

  describe('5. Ajustes complementares', () => {
    it('validação de capacidade de agenda: 1 a 50', async () => {
      // Tentar atualizar com capacidade = 55 (fora do limite 1-50)
      const resMax = await request(app.getHttpServer())
        .put('/fornecedores/meu-perfil')
        .set('Authorization', `Bearer ${tokenForn1}`)
        .send({
          nomeComercial: 'Som & Luz Pro Atualizado',
          descricao: 'Descrição atualizada',
          municipioId: 3550308,
          capacidadePorDia: 55,
        });
      expect(resMax.status).toBe(400);

      // Atualizar com capacidade = 10 (válido)
      const resOk = await request(app.getHttpServer())
        .put('/fornecedores/meu-perfil')
        .set('Authorization', `Bearer ${tokenForn1}`)
        .send({
          nomeComercial: 'Som & Luz Pro Atualizado',
          descricao: 'Descrição atualizada',
          municipioId: 3550308,
          capacidadePorDia: 10,
        });
      expect(resOk.status).toBe(200);
      expect(resOk.body.capacidadePorDia).toBe(10);
    });

    it('POST /avaliacoes/:id/resposta por terceiro responde 404 (e não 403)', async () => {
      // Cria evento, contratação e avaliação
      const evt = await prisma.evento.create({
        data: {
          organizadorId: usuarioOrgId,
          nome: 'Casamento Avaliação 404',
          descricao: 'Teste de 404',
          data: dataMeioDiaUtc(-5),
          municipioId: 3550308,
          cidade: 'São Paulo',
          uf: 'SP',
          status: 'ATIVO',
        },
      });
      const sol = await prisma.solicitacao.create({
        data: {
          eventoId: evt.id,
          perfilFornecedorId: perfilForn1Id,
          mensagem: 'Teste',
          status: 'CONTRATADA',
        },
      });
      const prop = await prisma.proposta.create({
        data: {
          solicitacaoId: sol.id,
          valor: 1000,
          percentualSinal: 40,
          valorSinal: 400,
          saldoRestante: 600,
          descricao: 'Teste',
          validaAte: new Date(),
          status: 'ACEITA',
        },
      });
      const cont = await prisma.contratacao.create({
        data: {
          propostaId: prop.id,
          eventoId: evt.id,
          perfilFornecedorId: perfilForn1Id,
          valor: 1000,
          percentualSinal: 40,
          valorSinal: 400,
          saldoRestante: 600,
          status: 'ATIVA',
        },
      });
      const aval = await prisma.avaliacao.create({
        data: {
          contratacaoId: cont.id,
          autor: 'ORGANIZADOR',
          nota: 5,
          qualidade: 5,
          pontualidade: 5,
          comunicacao: 5,
          cumpriuProposta: 5,
          custoBeneficio: 5,
          comentario: 'Serviço excelente!',
          revelada: true,
        },
      });

      // Outro fornecedor (tokenForn2) tenta responder -> deve responder 404
      const resTerceiro = await request(app.getHttpServer())
        .post(`/avaliacoes/${aval.id}/resposta`)
        .set('Authorization', `Bearer ${tokenForn2}`)
        .send({
          resposta: 'Não sou o fornecedor mas quero responder',
        });
      expect(resTerceiro.status).toBe(404);
    });
  });
});
