import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import {
  CategoriaServico,
  EtapaDiaD,
  PrismaClient,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusEvento,
  StatusProposta,
  StatusSolicitacao,
} from '../../src/generated/prisma/client';
import { limparTabelas, obterPrismaClient } from './setup';

describe('Modo Dia D (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;

  let tokenOrg: string;
  let idOrg: string;
  let tokenForn: string;
  let idForn: string;
  let perfilFornId: string;
  let tokenOutro: string;
  let idOutro: string;

  let eventoId: string;
  let contratacaoId: string;

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const http = () => request(app.getHttpServer());

  const cadastrar = async (nome: string, email: string, perfil: 'ORGANIZADOR' | 'FORNECEDOR') => {
    const r = await http()
      .post('/auth/cadastro')
      .send({
        nome,
        email,
        senha: 'SenhaSegura123!',
        perfil,
        aceiteTermosVersao: '1.0',
      });
    return { token: r.body.accessToken as string, id: r.body.usuario.id as string };
  };

  beforeAll(async () => {
    prisma = obterPrismaClient();

    jest.spyOn(ThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(ThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await limparTabelas();

    const org = await cadastrar('Laura Organizadora', 'laura@teste.com', 'ORGANIZADOR');
    tokenOrg = org.token;
    idOrg = org.id;

    const forn = await cadastrar('Som e Luz Pro', 'som@fornecedor.com', 'FORNECEDOR');
    tokenForn = forn.token;
    idForn = forn.id;

    const outro = await cadastrar('Estranho Silva', 'estranho@teste.com', 'ORGANIZADOR');
    tokenOutro = outro.token;
    idOutro = outro.id;

    // Criar perfil do fornecedor
    const perfilForn = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: idForn,
        nomeComercial: 'Som e Luz Pro LTDA',
        telefone: '11988887777',
        descricao: 'Especialista em som e luz profissional para grandes eventos.',
        cidade: 'São Paulo',
        uf: 'SP',
        municipioId: 3550308,
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      },
    });
    perfilFornId = perfilForn.id;

    // Criar evento para hoje
    const hoje = new Date();
    const evento = await prisma.evento.create({
      data: {
        nome: 'Casamento dos Sonhos',
        tipoEvento: 'Casamento',
        data: hoje,
        horarioInicio: '19:00',
        horarioFim: '03:00',
        endereco: 'Av. Paulista, 1000',
        cidade: 'São Paulo',
        uf: 'SP',
        convidadosEstimados: 120,
        status: StatusEvento.ATIVO,
        organizadorId: idOrg,
      },
    });
    eventoId = evento.id;

    // Criar serviço e solicitação/proposta/contratação
    const servico = await prisma.servico.create({
      data: {
        perfilFornecedorId: perfilFornId,
        categoria: CategoriaServico.MUSICA,
        titulo: 'Sonorização e Iluminação Cênica',
        descricao: 'Serviço completo de som e iluminação cênica para o evento.',
      },
    });

    const solicitacao = await prisma.solicitacao.create({
      data: {
        eventoId,
        perfilFornecedorId: perfilFornId,
        servicoId: servico.id,
        mensagem: 'Gostaria de orçamento para o casamento.',
        status: StatusSolicitacao.RESPONDIDA,
      },
    });

    const proposta = await prisma.proposta.create({
      data: {
        solicitacaoId: solicitacao.id,
        valor: 5000,
        descricao: 'Proposta completa para sonorização e luz',
        validaAte: new Date(Date.now() + 86400000),
        status: StatusProposta.ACEITA,
      },
    });

    const contratacao = await prisma.contratacao.create({
      data: {
        eventoId,
        perfilFornecedorId: perfilFornId,
        propostaId: proposta.id,
        valor: 5000,
        status: StatusContratacao.ATIVA,
      },
    });
    contratacaoId = contratacao.id;
  });

  describe('GET /eventos/:id/dia-d', () => {
    it('bloqueia usuário sem permissão (403)', async () => {
      const res = await http()
        .get(`/eventos/${eventoId}/dia-d`)
        .set(auth(tokenOutro));

      expect(res.status).toBe(403);
    });

    it('retorna dados do painel do Dia D para o organizador', async () => {
      const res = await http()
        .get(`/eventos/${eventoId}/dia-d`)
        .set(auth(tokenOrg));

      expect(res.status).toBe(200);
      expect(res.body.evento.id).toBe(eventoId);
      expect(res.body.estaNoDiaD).toBe(true);
      expect(res.body.fornecedores).toHaveLength(1);
      expect(res.body.fornecedores[0].nomeComercial).toBe('Som e Luz Pro LTDA');
      expect(res.body.fornecedores[0].etapaAtual).toBeNull();
    });
  });

  describe('GET /contratacoes/:id/dia-d', () => {
    it('bloqueia usuário não autorizado (403)', async () => {
      const res = await http()
        .get(`/contratacoes/${contratacaoId}/dia-d`)
        .set(auth(tokenOutro));

      expect(res.status).toBe(403);
    });

    it('permite consulta pelo fornecedor contratado', async () => {
      const res = await http()
        .get(`/contratacoes/${contratacaoId}/dia-d`)
        .set(auth(tokenForn));

      expect(res.status).toBe(200);
      expect(res.body.contratacaoId).toBe(contratacaoId);
      expect(res.body.etapaAtual).toBeNull();
      expect(res.body.estaNoDiaD).toBe(true);
    });
  });

  describe('POST /contratacoes/:id/dia-d/status', () => {
    it('rejeita check-in de usuário alheio (403)', async () => {
      const res = await http()
        .post(`/contratacoes/${contratacaoId}/dia-d/status`)
        .set(auth(tokenOutro))
        .send({ etapa: EtapaDiaD.CHEGOU });

      expect(res.status).toBe(403);
    });

    it('rejeita etapa inválida (400)', async () => {
      const res = await http()
        .post(`/contratacoes/${contratacaoId}/dia-d/status`)
        .set(auth(tokenForn))
        .send({ etapa: 'ETAPA_INEXISTENTE' });

      expect(res.status).toBe(400);
    });

    it('fornecedor registra check-in com sucesso e organizador enxerga no painel', async () => {
      const resCheckin = await http()
        .post(`/contratacoes/${contratacaoId}/dia-d/status`)
        .set(auth(tokenForn))
        .send({ etapa: EtapaDiaD.CHEGOU });

      expect(resCheckin.status).toBe(200);
      expect(resCheckin.body.etapaAtual).toBe(EtapaDiaD.CHEGOU);
      expect(resCheckin.body.rotuloEtapa).toBe('Chegou');

      // Consultar painel do organizador
      const resPainel = await http()
        .get(`/eventos/${eventoId}/dia-d`)
        .set(auth(tokenOrg));

      expect(resPainel.status).toBe(200);
      expect(resPainel.body.fornecedores[0].etapaAtual).toBe(EtapaDiaD.CHEGOU);
      expect(resPainel.body.fornecedores[0].rotuloEtapa).toBe('Chegou');
      expect(resPainel.body.fornecedores[0].historico).toHaveLength(1);
    });

    it('impede reversão após finalização do serviço (400)', async () => {
      // Finalizar
      await http()
        .post(`/contratacoes/${contratacaoId}/dia-d/status`)
        .set(auth(tokenForn))
        .send({ etapa: EtapaDiaD.FINALIZADO });

      // Tentar voltar para MONTANDO
      const resVoltar = await http()
        .post(`/contratacoes/${contratacaoId}/dia-d/status`)
        .set(auth(tokenForn))
        .send({ etapa: EtapaDiaD.MONTANDO });

      expect(resVoltar.status).toBe(400);
      expect(resVoltar.body.message).toContain('finalizado');
    });
  });
});
