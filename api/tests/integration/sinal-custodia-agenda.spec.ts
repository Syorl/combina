import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { StatusContratacao, StatusPagamento, TipoPagamento } from '../../src/generated/prisma/client';
import { ContratacoesCronService } from '../../src/modules/contratacoes/service/contratacoes-cron.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';

describe('Sinal, Custódia, Repasse, Crédito e Agenda do Fornecedor (Integração)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let cronService: ContratacoesCronService;

  let tokenOrg1: string;
  let tokenOrg2: string;
  let tokenTerceiro: string;
  let tokenForn1: string;
  let tokenForn2: string;
  let tokenAdmin: string;

  let forn1PerfilId: string;
  let forn2PerfilId: string;
  let org1UsuarioId: string;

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
    // 1. Cadastra Admin
    const senhaHashAdmin = await gerarHashSenha('AdminForte123!');
    await prisma.usuario.create({
      data: {
        nome: 'Admin Master',
        email: 'admin.f603@teste.com',
        senhaHash: senhaHashAdmin,
        perfil: 'ADMIN',
      },
    });
    const resAdmin = await request(app.getHttpServer()).post('/auth/login').send({
      email: 'admin.f603@teste.com',
      senha: 'AdminForte123!',
    });
    tokenAdmin = resAdmin.body.accessToken;

    // 2. Cadastra Org 1
    const resOrg1 = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Mariana Organizadora',
      email: 'mariana.org@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });
    tokenOrg1 = resOrg1.body.accessToken;
    org1UsuarioId = resOrg1.body.usuario.id;

    // 3. Cadastra Org 2
    const resOrg2 = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Lucas Organizador',
      email: 'lucas.org@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });
    tokenOrg2 = resOrg2.body.accessToken;

    // 4. Cadastra Terceiro
    const resTerc = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Pedro Terceiro',
      email: 'pedro.terceiro@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });
    tokenTerceiro = resTerc.body.accessToken;

    // 5. Cadastra Forn 1 e aprova
    const resForn1 = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Buffet Estrela',
      email: 'estrela.forn@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'FORNECEDOR',
        aceiteTermosVersao: '1.0',
      });
    tokenForn1 = resForn1.body.accessToken;

    const resPerfil1 = await request(app.getHttpServer())
      .put('/fornecedores/meu-perfil')
      .set('Authorization', `Bearer ${tokenForn1}`)
      .send({
        nomeComercial: 'Buffet Estrela Gourmet',
        descricao: 'Buffet requintado de eventos',
        municipioId: 3509502,
        capacidadePorDia: 1,
      });
    forn1PerfilId = resPerfil1.body.id;

    await request(app.getHttpServer())
      .post(`/admin/fornecedores/${forn1PerfilId}/aprovar`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .expect(200);

    // 6. Cadastra Forn 2 e aprova
    const resForn2 = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Fotografia Luz',
      email: 'luz.forn@teste.com',
      senha: 'SenhaSegura123!',
      perfil: 'FORNECEDOR',
        aceiteTermosVersao: '1.0',
      });
    tokenForn2 = resForn2.body.accessToken;

    const resPerfil2 = await request(app.getHttpServer())
      .put('/fornecedores/meu-perfil')
      .set('Authorization', `Bearer ${tokenForn2}`)
      .send({
        nomeComercial: 'Luz Fotografia',
        descricao: 'Fotos e vídeos de casamento',
        municipioId: 3509502,
        capacidadePorDia: 2,
      });
    forn2PerfilId = resPerfil2.body.id;

    await request(app.getHttpServer())
      .post(`/admin/fornecedores/${forn2PerfilId}/aprovar`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .expect(200);
  });

  describe('Fluxo completo: Aceite -> Pré-reserva 48h -> Sinal com Recibo CMB -> Saldo -> Repasse', () => {
    it('cria proposta com percentual de sinal customizado (35%), aceita gerando pré-reserva, paga sinal, quita saldo e repassa após 2 dias úteis', async () => {
      // 1. Cria evento para daqui a 60 dias com endereço completo
      const dataEvento = new Date(Date.now() + 60 * 24 * 3600 * 1000);
      const resEvento = await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          nome: 'Casamento Mariana & Roberto',
          data: dataEvento.toISOString(),
          municipioId: 3509502,
          endereco: 'Rua das Flores, 123, Sala 4',
        })
        .expect(201);
      const eventoId = resEvento.body.id;

      // 2. Solicitação
      const resSol = await request(app.getHttpServer())
        .post('/solicitacoes')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          eventoId,
          fornecedorId: forn1PerfilId,
          mensagem: 'Gostaria de menu degustação',
        })
        .expect(201);
      const solicitacaoId = resSol.body.id;

      // 3. Fornecedor envia proposta com percentualSinal = 35% de 7.200,00
      const resProp = await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/propostas`)
        .set('Authorization', `Bearer ${tokenForn1}`)
        .send({
          valor: 7200,
          percentualSinal: 35,
          descricao: 'Menu completo com 35% de sinal',
          validaAte: new Date(Date.now() + 10 * 24 * 3600 * 1000).toISOString(),
        })
        .expect(201);
      const propostaId = resProp.body.id;

      expect(resProp.body.percentualSinal).toBe(35);
      // 35% de 7200 = 2520, saldo = 4680
      expect(Number(resProp.body.valorSinal)).toBe(2520);
      expect(Number(resProp.body.saldoRestante)).toBe(4680);

      // 4. Fornecedor 1 consulta disponibilidade para a data do evento (deve estar livre)
      const dataStr = dataEvento.toISOString().slice(0, 10);
      const resDispAntes = await request(app.getHttpServer())
        .get(`/fornecedores/${forn1PerfilId}/disponibilidade?data=${dataStr}`)
        .expect(200);
      expect(resDispAntes.body.disponivel).toBe(true);

      // 5. Organizador aceita a proposta -> gera contratação PRE_RESERVADA (+48h)
      const resAceite = await request(app.getHttpServer())
        .post(`/propostas/${propostaId}/aceitar`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);

      const contratacaoId = resAceite.body.id;
      expect(resAceite.body.status).toBe(StatusContratacao.PRE_RESERVADA);
      expect(Number(resAceite.body.valorSinal)).toBe(2520);
      expect(Number(resAceite.body.saldoRestante)).toBe(4680);
      expect(resAceite.body.preReservaExpiraEm).toBeDefined();

      // 6. Fornecedor consulta a contratação pré-reservada: o endereço do evento DEVE VIR MASCARADO (null)
      const resDetalhesForn = await request(app.getHttpServer())
        .get(`/contratacoes/${contratacaoId}`)
        .set('Authorization', `Bearer ${tokenForn1}`)
        .expect(200);
      expect(resDetalhesForn.body.evento.endereco).toBeNull();

      // 7. Data fica ocupada na agenda do fornecedor devido à pré-reserva
      const resDispOcupada = await request(app.getHttpServer())
        .get(`/fornecedores/${forn1PerfilId}/disponibilidade?data=${dataStr}`)
        .expect(200);
      expect(resDispOcupada.body.disponivel).toBe(false);

      // 8. Organizador paga o sinal via PIX
      const resSinal = await request(app.getHttpServer())
        .post(`/contratacoes/${contratacaoId}/pagar-sinal`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({ forma: 'PIX' })
        .expect(200);

      expect(resSinal.body.status).toBe(StatusContratacao.ATIVA);
      expect(resSinal.body.reciboSinal).toMatch(/^CMB-\d{6}$/);
      expect(resSinal.body.sinalPagoEm).toBeDefined();
      expect(resSinal.body.pagamentos).toHaveLength(1);
      expect(resSinal.body.pagamentos[0]).toMatchObject({
        tipo: TipoPagamento.SINAL,
        status: StatusPagamento.EM_CUSTODIA,
        forma: 'PIX',
        recibo: resSinal.body.reciboSinal,
      });
      expect(Number(resSinal.body.pagamentos[0].valor)).toBe(2520);

      // 9. Com status ATIVA, o endereço agora é revelado ao fornecedor!
      const resDetalhesFornAtiva = await request(app.getHttpServer())
        .get(`/contratacoes/${contratacaoId}`)
        .set('Authorization', `Bearer ${tokenForn1}`)
        .expect(200);
      expect(resDetalhesFornAtiva.body.evento.endereco).toBe('Rua das Flores, 123, Sala 4');

      // 10. Tentar pagar o sinal uma segunda vez retorna 409 Conflict
      await request(app.getHttpServer())
        .post(`/contratacoes/${contratacaoId}/pagar-sinal`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({ forma: 'PIX' })
        .expect(409);

      // 11. Organizador quita o saldo restante via CARTAO
      const resSaldo = await request(app.getHttpServer())
        .post(`/contratacoes/${contratacaoId}/pagar-saldo`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({ forma: 'CARTAO' })
        .expect(200);

      expect(resSaldo.body.status).toBe(StatusContratacao.ATIVA);
      expect(resSaldo.body.saldoPagoEm).toBeDefined();
      expect(resSaldo.body.reciboSaldo).toMatch(/^CMB-\d{6}$/);
      expect(resSaldo.body.pagamentos).toHaveLength(2);

      const pagSaldo = resSaldo.body.pagamentos.find((p: any) => p.tipo === TipoPagamento.SALDO);
      expect(pagSaldo).toBeDefined();
      expect(pagSaldo.status).toBe(StatusPagamento.EM_CUSTODIA);
      expect(pagSaldo.forma).toBe('CARTAO');
      expect(Number(pagSaldo.valor)).toBe(4680);

      // 12. Pagar o saldo novamente retorna 409
      await request(app.getHttpServer())
        .post(`/contratacoes/${contratacaoId}/pagar-saldo`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({ forma: 'CARTAO' })
        .expect(409);

      // 13. Simulação de repasse após o evento:
      // Alteramos no banco a data do evento para 3 dias úteis no passado
      const dataPassada = new Date(Date.now() - 5 * 24 * 3600 * 1000); // 5 dias corridos atrás (garante > 2 dias úteis)
      await prisma.evento.update({
        where: { id: eventoId },
        data: { data: dataPassada },
      });

      // Executa o cron de repasse de custódia
      const repasses = await cronService.processarRepassesCustodia();
      expect(repasses).toBeGreaterThanOrEqual(1);

      // Verifica se os pagamentos transicionaram para REPASSADO
      const contratacaoRepassada = await prisma.contratacao.findUniqueOrThrow({
        where: { id: contratacaoId },
        include: { pagamentos: true },
      });

      expect(contratacaoRepassada.repassadoEm).not.toBeNull();
      for (const pag of contratacaoRepassada.pagamentos) {
        expect(pag.status).toBe(StatusPagamento.REPASSADO);
        expect(pag.repassadoEm).not.toBeNull();
      }
    });

    it('expira pré-reserva vencida após 48h, libera data da agenda e impede pagamento de sinal', async () => {
      const dataEvento = new Date(Date.now() + 40 * 24 * 3600 * 1000);
      const resEvento = await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          nome: 'Festa de Aniversário',
          data: dataEvento.toISOString(),
          municipioId: 3509502,
        })
        .expect(201);
      const eventoId = resEvento.body.id;

      const resSol = await request(app.getHttpServer())
        .post('/solicitacoes')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          eventoId,
          fornecedorId: forn1PerfilId,
          mensagem: 'Orçamento bolo',
        })
        .expect(201);

      const resProp = await request(app.getHttpServer())
        .post(`/solicitacoes/${resSol.body.id}/propostas`)
        .set('Authorization', `Bearer ${tokenForn1}`)
        .send({
          valor: 1000,
          descricao: 'Bolo e doces',
          validaAte: new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString(),
        })
        .expect(201);

      const resAceite = await request(app.getHttpServer())
        .post(`/propostas/${resProp.body.id}/aceitar`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);
      const contratacaoId = resAceite.body.id;

      // Simula que a pré-reserva expirou há 1 hora
      const dataExpirada = new Date(Date.now() - 3600 * 1000);
      await prisma.contratacao.update({
        where: { id: contratacaoId },
        data: { preReservaExpiraEm: dataExpirada },
      });

      // Roda o cron de expiração
      const expiradas = await cronService.expirarPreReservas();
      expect(expiradas).toBeGreaterThanOrEqual(1);

      // Status no banco deve ser EXPIRADA
      const cBanco = await prisma.contratacao.findUniqueOrThrow({
        where: { id: contratacaoId },
      });
      expect(cBanco.status).toBe(StatusContratacao.EXPIRADA);

      // A data deve voltar a ficar disponível na agenda do fornecedor
      const dataStr = dataEvento.toISOString().slice(0, 10);
      const resDisp = await request(app.getHttpServer())
        .get(`/fornecedores/${forn1PerfilId}/disponibilidade?data=${dataStr}`)
        .expect(200);
      expect(resDisp.body.disponivel).toBe(true);

      // Tentar pagar sinal de contratação expirada retorna 409
      await request(app.getHttpServer())
        .post(`/contratacoes/${contratacaoId}/pagar-sinal`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({ forma: 'PIX' })
        .expect(409);
    });
  });

  describe('Concorrência e Agenda do Fornecedor', () => {
    it('dois aceites para a mesma data com capacidade = 1: o segundo é bloqueado por indisponibilidade', async () => {
      const dataEvento = new Date(Date.now() + 45 * 24 * 3600 * 1000);

      // Org 1 cria evento
      const resEv1 = await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          nome: 'Evento Org 1',
          data: dataEvento.toISOString(),
          municipioId: 3509502,
        })
        .expect(201);

      // Org 2 cria evento na MESMA data
      const resEv2 = await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrg2}`)
        .send({
          nome: 'Evento Org 2',
          data: dataEvento.toISOString(),
          municipioId: 3509502,
        })
        .expect(201);

      // Ambos solicitam para Forn 1 (que tem capacidadePorDia = 1)
      const resSol1 = await request(app.getHttpServer())
        .post('/solicitacoes')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          eventoId: resEv1.body.id,
          fornecedorId: forn1PerfilId,
          mensagem: 'Solicitação 1',
        })
        .expect(201);

      const resSol2 = await request(app.getHttpServer())
        .post('/solicitacoes')
        .set('Authorization', `Bearer ${tokenOrg2}`)
        .send({
          eventoId: resEv2.body.id,
          fornecedorId: forn1PerfilId,
          mensagem: 'Solicitação 2',
        })
        .expect(201);

      const resProp1 = await request(app.getHttpServer())
        .post(`/solicitacoes/${resSol1.body.id}/propostas`)
        .set('Authorization', `Bearer ${tokenForn1}`)
        .send({
          valor: 2000,
          descricao: 'Proposta 1',
          validaAte: new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString(),
        })
        .expect(201);

      const resProp2 = await request(app.getHttpServer())
        .post(`/solicitacoes/${resSol2.body.id}/propostas`)
        .set('Authorization', `Bearer ${tokenForn1}`)
        .send({
          valor: 2000,
          descricao: 'Proposta 2',
          validaAte: new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString(),
        })
        .expect(201);

      // Org 1 aceita primeiro -> sucesso (200)
      await request(app.getHttpServer())
        .post(`/propostas/${resProp1.body.id}/aceitar`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);

      // Org 2 tenta aceitar para o mesmo fornecedor na mesma data -> rejeitado com 409 Conflict
      const resConflito = await request(app.getHttpServer())
        .post(`/propostas/${resProp2.body.id}/aceitar`)
        .set('Authorization', `Bearer ${tokenOrg2}`)
        .expect(409);

      expect(resConflito.body.message.toLowerCase()).toContain('capacidade máxima');
    });

    it('fornecedor bloqueia período na agenda via BloqueioAgenda e consulta agenda do mês', async () => {
      const dataInicio = '2026-11-15';
      const dataFim = '2026-11-20';

      // 1. Bloqueia intervalo
      const resBloqueio = await request(app.getHttpServer())
        .post('/fornecedores/agenda/bloqueios')
        .set('Authorization', `Bearer ${tokenForn1}`)
        .send({
          dataInicio,
          dataFim,
          motivo: 'Férias coletivas da equipe',
        })
        .expect(201);

      expect(resBloqueio.body.id).toBeDefined();
      expect(resBloqueio.body.motivo).toBe('Férias coletivas da equipe');

      // 2. Consulta disponibilidade no dia 16/11 -> indisponível
      const resDisp = await request(app.getHttpServer())
        .get(`/fornecedores/${forn1PerfilId}/disponibilidade?data=2026-11-16`)
        .expect(200);
      expect(resDisp.body.disponivel).toBe(false);
      expect(resDisp.body.motivo).toBe('Férias coletivas da equipe');

      // 3. Fornecedor consulta a agenda do mês de novembro
      const resAgendaMes = await request(app.getHttpServer())
        .get('/fornecedores/agenda?mes=2026-11')
        .set('Authorization', `Bearer ${tokenForn1}`)
        .expect(200);

      expect(resAgendaMes.body.capacidadePorDia).toBe(1);
      expect(resAgendaMes.body.bloqueios).toHaveLength(1);
      expect(resAgendaMes.body.bloqueios[0].motivo).toBe('Férias coletivas da equipe');

      // 4. Remove o bloqueio
      await request(app.getHttpServer())
        .delete(`/fornecedores/agenda/bloqueios/${resBloqueio.body.id}`)
        .set('Authorization', `Bearer ${tokenForn1}`)
        .expect(204);

      // 5. Dia 16/11 volta a ficar disponível
      const resDispDepois = await request(app.getHttpServer())
        .get(`/fornecedores/${forn1PerfilId}/disponibilidade?data=2026-11-16`)
        .expect(200);
      expect(resDispDepois.body.disponivel).toBe(true);
    });

    it('encerramento automático de concorrentes: ao pagar sinal, propostas de outros fornecedores na mesma solicitação viram RECUSADA', async () => {
      const dataEvento = new Date(Date.now() + 50 * 24 * 3600 * 1000);
      const resEvento = await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          nome: 'Casamento com Múltiplas Propostas',
          data: dataEvento.toISOString(),
          municipioId: 3509502,
        })
        .expect(201);
      const eventoId = resEvento.body.id;

      // Solicitação
      const resSol = await request(app.getHttpServer())
        .post('/solicitacoes')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          eventoId,
          fornecedorId: forn1PerfilId,
          mensagem: 'Cotação geral',
        })
        .expect(201);
      const solicitacaoId = resSol.body.id;

      // Forn 1 envia Proposta A
      const resPropA = await request(app.getHttpServer())
        .post(`/solicitacoes/${solicitacaoId}/propostas`)
        .set('Authorization', `Bearer ${tokenForn1}`)
        .send({
          valor: 3000,
          descricao: 'Opção Buffet A',
          validaAte: new Date(Date.now() + 10 * 24 * 3600 * 1000).toISOString(),
        })
        .expect(201);

      // Simula uma segunda proposta concorrente inserida diretamente na mesma solicitação
      const propConcorrente = await prisma.proposta.create({
        data: {
          solicitacaoId,
          valor: 2800,
          valorSinal: 1120,
          saldoRestante: 1680,
          percentualSinal: 40,
          descricao: 'Opção Concorrente B',
          validaAte: new Date(Date.now() + 10 * 24 * 3600 * 1000),
          status: 'ENVIADA',
        },
      });

      // Org aceita Proposta A
      const resAceite = await request(app.getHttpServer())
        .post(`/propostas/${resPropA.body.id}/aceitar`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);

      // Paga o sinal de A
      await request(app.getHttpServer())
        .post(`/contratacoes/${resAceite.body.id}/pagar-sinal`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({ forma: 'PIX' })
        .expect(200);

      // A proposta concorrente DEVE ter sido recusada automaticamente
      const concAtualizada = await prisma.proposta.findUniqueOrThrow({
        where: { id: propConcorrente.id },
      });
      expect(concAtualizada.status).toBe('RECUSADA');
    });
  });

  describe('Cancelamento pelo Fornecedor, Compensação de R$ 100 e Abatimento de Crédito', () => {
    it('fornecedor cancela -> 100% de reembolso + crédito de R$ 100 ao organizador; novo contrato abate o crédito no sinal', async () => {
      const dataEvento = new Date(Date.now() + 45 * 24 * 3600 * 1000);

      // 1. Contratação inicial
      const resEv = await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          nome: 'Evento Cancelamento Teste',
          data: dataEvento.toISOString(),
          municipioId: 3509502,
        })
        .expect(201);

      const resSol = await request(app.getHttpServer())
        .post('/solicitacoes')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          eventoId: resEv.body.id,
          fornecedorId: forn1PerfilId,
          mensagem: 'Buffet',
        })
        .expect(201);

      const resProp = await request(app.getHttpServer())
        .post(`/solicitacoes/${resSol.body.id}/propostas`)
        .set('Authorization', `Bearer ${tokenForn1}`)
        .send({
          valor: 2000,
          percentualSinal: 40,
          descricao: 'Menu Buffet',
          validaAte: new Date(Date.now() + 10 * 24 * 3600 * 1000).toISOString(),
        })
        .expect(201);

      const resAceite = await request(app.getHttpServer())
        .post(`/propostas/${resProp.body.id}/aceitar`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);
      const contratacao1Id = resAceite.body.id;

      // Paga o sinal de 800 (40% de 2000)
      await request(app.getHttpServer())
        .post(`/contratacoes/${contratacao1Id}/pagar-sinal`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({ forma: 'PIX' })
        .expect(200);

      // 2. Fornecedor cancela a contratação
      const resCancel = await request(app.getHttpServer())
        .post(`/contratacoes/${contratacao1Id}/cancelar`)
        .set('Authorization', `Bearer ${tokenForn1}`)
        .send({ motivo: 'Incompatibilidade técnica imprevista' })
        .expect(200);

      expect(resCancel.body.status).toBe(StatusContratacao.CANCELADA);
      // Reembolso de 100% do que foi pago (800)
      const reembolso = resCancel.body.pagamentos.find((p: any) => p.tipo === TipoPagamento.REEMBOLSO);
      expect(Number(reembolso.valor)).toBe(800);

      // 3. Organizador consulta seus créditos: deve ter R$ 100 disponível
      const resCreditos = await request(app.getHttpServer())
        .get('/contratacoes/meus-creditos')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);

      expect(Number(resCreditos.body.saldoDisponivel)).toBe(100);
      expect(resCreditos.body.creditos).toHaveLength(1);
      expect(Number(resCreditos.body.creditos[0].valor)).toBe(100);
      expect(Number(resCreditos.body.creditos[0].saldo)).toBe(100);

      // 4. Organizador contrata um SEGUNDO fornecedor (Forn 2)
      const resSol2 = await request(app.getHttpServer())
        .post('/solicitacoes')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          eventoId: resEv.body.id,
          fornecedorId: forn2PerfilId,
          mensagem: 'Fotografia substituta',
        })
        .expect(201);

      const resProp2 = await request(app.getHttpServer())
        .post(`/solicitacoes/${resSol2.body.id}/propostas`)
        .set('Authorization', `Bearer ${tokenForn2}`)
        .send({
          valor: 1500,
          percentualSinal: 40,
          descricao: 'Fotografia completa',
          validaAte: new Date(Date.now() + 10 * 24 * 3600 * 1000).toISOString(),
        })
        .expect(201);

      const resAceite2 = await request(app.getHttpServer())
        .post(`/propostas/${resProp2.body.id}/aceitar`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);
      const contratacao2Id = resAceite2.body.id;

      // Sinal total seria 600 (40% de 1500).
      // Ao pagar o sinal, o crédito de 100 deve ser abatido!
      const resSinal2 = await request(app.getHttpServer())
        .post(`/contratacoes/${contratacao2Id}/pagar-sinal`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({ forma: 'PIX' })
        .expect(200);

      expect(resSinal2.body.status).toBe(StatusContratacao.ATIVA);
      expect(Number(resSinal2.body.creditoUsado)).toBe(100);

      // O pagamento efetivo no PIX é 600 - 100 = 500
      const pagSinal = resSinal2.body.pagamentos.find((p: any) => p.tipo === TipoPagamento.SINAL);
      expect(Number(pagSinal.valor)).toBe(500);

      // 5. Saldo de créditos do organizador agora deve ser 0
      const resCreditosDepois = await request(app.getHttpServer())
        .get('/contratacoes/meus-creditos')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);
      expect(Number(resCreditosDepois.body.saldoDisponivel)).toBe(0);
    });

    it('terceiro não relacionado tenta pagar sinal, saldo ou acessar contratação -> 404', async () => {
      const dataEvento = new Date(Date.now() + 45 * 24 * 3600 * 1000);
      const resEv = await request(app.getHttpServer())
        .post('/eventos')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          nome: 'Evento Privacidade',
          data: dataEvento.toISOString(),
          municipioId: 3509502,
        })
        .expect(201);

      const resSol = await request(app.getHttpServer())
        .post('/solicitacoes')
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .send({
          eventoId: resEv.body.id,
          fornecedorId: forn1PerfilId,
          mensagem: 'Buffet',
        })
        .expect(201);

      const resProp = await request(app.getHttpServer())
        .post(`/solicitacoes/${resSol.body.id}/propostas`)
        .set('Authorization', `Bearer ${tokenForn1}`)
        .send({
          valor: 1000,
          descricao: 'Proposta Segredo',
          validaAte: new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString(),
        })
        .expect(201);

      const resAceite = await request(app.getHttpServer())
        .post(`/propostas/${resProp.body.id}/aceitar`)
        .set('Authorization', `Bearer ${tokenOrg1}`)
        .expect(200);
      const contratacaoId = resAceite.body.id;

      // Terceiro tenta consultar a contratação
      await request(app.getHttpServer())
        .get(`/contratacoes/${contratacaoId}`)
        .set('Authorization', `Bearer ${tokenTerceiro}`)
        .expect(404);

      // Terceiro tenta pagar o sinal
      await request(app.getHttpServer())
        .post(`/contratacoes/${contratacaoId}/pagar-sinal`)
        .set('Authorization', `Bearer ${tokenTerceiro}`)
        .send({ forma: 'PIX' })
        .expect(404);

      // Terceiro tenta pagar o saldo
      await request(app.getHttpServer())
        .post(`/contratacoes/${contratacaoId}/pagar-saldo`)
        .set('Authorization', `Bearer ${tokenTerceiro}`)
        .send({ forma: 'PIX' })
        .expect(404);
    });
  });
});
