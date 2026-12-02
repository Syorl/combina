import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { OrigemBloqueioAgenda, PrismaClient, StatusContratacao, StatusProposta } from '../../src/generated/prisma/client';
import { limparTabelas, obterPrismaClient } from './setup';

describe('Agenda e Pacotes do Fornecedor (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;

  let tokenOrg: string;
  let idOrg: string;
  let tokenFornA: string;
  let idFornA: string;
  let perfilFornAId: string;
  let tokenFornB: string;
  let idFornB: string;
  let perfilFornBId: string;

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const http = () => request(app.getHttpServer());

  const diaFuturoIso = (dias: number): string => {
    const data = new Date();
    data.setUTCHours(12, 0, 0, 0);
    data.setUTCDate(data.getUTCDate() + dias);
    return data.toISOString().slice(0, 10);
  };

  const mesFuturoInfo = (meses = 2): { mes: string; dia10: string; dia11: string } => {
    const agora = new Date();
    const alvo = new Date(Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth() + meses, 10, 12, 0, 0));
    const mes = alvo.toISOString().slice(0, 7);
    return { mes, dia10: `${mes}-10`, dia11: `${mes}-11` };
  };

  const cadastrar = async (nome: string, email: string, perfil: 'ORGANIZADOR' | 'FORNECEDOR') => {
    const r = await http()
      .post('/auth/cadastro')
      .send({ nome, email, senha: 'SenhaSegura123!', perfil,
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
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await limparTabelas();

    const org = await cadastrar('Mariana Organizadora', 'mariana.org@teste.com', 'ORGANIZADOR');
    const fornA = await cadastrar('Buffet Imperial', 'imperial@fornecedor.com', 'FORNECEDOR');
    const fornB = await cadastrar('Doces Finos Gourmet', 'doces@fornecedor.com', 'FORNECEDOR');

    tokenOrg = org.token;
    idOrg = org.id;
    tokenFornA = fornA.token;
    idFornA = fornA.id;
    tokenFornB = fornB.token;
    idFornB = fornB.id;

    // Perfil Fornecedor A (Buffet em SP)
    const pA = await http()
      .put('/fornecedores/meu-perfil')
      .set(auth(tokenFornA))
      .send({ nomeComercial: 'Buffet Imperial', descricao: 'Buffet completo', municipioId: 3550308 });
    perfilFornAId = pA.body.id;
    await prisma.perfilFornecedor.update({ where: { id: perfilFornAId }, data: { statusAprovacao: 'APROVADO' } });

    // Perfil Fornecedor B (Doces em SP)
    const pB = await http()
      .put('/fornecedores/meu-perfil')
      .set(auth(tokenFornB))
      .send({ nomeComercial: 'Doces Finos Gourmet', descricao: 'Doces finos', municipioId: 3550308 });
    perfilFornBId = pB.body.id;
    await prisma.perfilFornecedor.update({ where: { id: perfilFornBId }, data: { statusAprovacao: 'APROVADO' } });
  });

  describe('1. Agenda do Fornecedor', () => {
    it('adiciona bloqueio manual, lista com motivo e remove; bloqueia IDOR de outro fornecedor', async () => {
      // 1. Fornecedor A adiciona bloqueio manual
      const diaBloqueio = diaFuturoIso(30);
      const resPost = await http()
        .post('/fornecedores/me/agenda')
        .set(auth(tokenFornA))
        .send({
          dataInicio: `${diaBloqueio}T00:00:00.000Z`,
          dataFim: `${diaBloqueio}T23:59:59.999Z`,
          motivo: 'Feriado de Natal',
        })
        .expect(201);

      expect(resPost.body.id).toBeDefined();
      expect(resPost.body.motivo).toBe('Feriado de Natal');
      expect(resPost.body.origem).toBe(OrigemBloqueioAgenda.MANUAL);
      const bloqueioId = resPost.body.id;

      // 2. Fornecedor A lista sua agenda (GET /fornecedores/me/agenda)
      const resLista = await http()
        .get('/fornecedores/me/agenda')
        .set(auth(tokenFornA))
        .expect(200);

      expect(resLista.body).toHaveLength(1);
      expect(resLista.body[0].id).toBe(bloqueioId);
      expect(resLista.body[0].motivo).toBe('Feriado de Natal');

      // 3. Fornecedor B tenta excluir bloqueio do Fornecedor A -> IDOR 404
      await http()
        .delete(`/fornecedores/me/agenda/${bloqueioId}`)
        .set(auth(tokenFornB))
        .expect(404);

      // 4. Fornecedor A remove seu próprio bloqueio -> 204
      await http()
        .delete(`/fornecedores/me/agenda/${bloqueioId}`)
        .set(auth(tokenFornA))
        .expect(204);

      // 5. Lista deve estar vazia
      const resListaVazia = await http()
        .get('/fornecedores/me/agenda')
        .set(auth(tokenFornA))
        .expect(200);
      expect(resListaVazia.body).toHaveLength(0);
    });

    it('bloqueio automático ao pagar sinal e liberação automática ao cancelar contratação', async () => {
      // 1. Criar evento para data específica
      const dataEventoStr = `${diaFuturoIso(45)}T12:00:00.000Z`;
      const resEvento = await http()
        .post('/eventos')
        .set(auth(tokenOrg))
        .send({
          nome: 'Casamento Mariana',
          data: dataEventoStr,
          municipioId: 3550308,
          convidadosEstimados: 100,
        })
        .expect(201);
      const eventoId = resEvento.body.id;

      // 2. Solicitação -> Fornecedor A
      const resSol = await http()
        .post('/solicitacoes')
        .set(auth(tokenOrg))
        .send({
          eventoId,
          fornecedorId: perfilFornAId,
          mensagem: 'Orçamento buffet',
        })
        .expect(201);
      const solicitacaoId = resSol.body.id;

      // 3. Proposta do Fornecedor A
      const resProp = await http()
        .post(`/solicitacoes/${solicitacaoId}/propostas`)
        .set(auth(tokenFornA))
        .send({
          valor: 5000,
          percentualSinal: 30,
          descricao: 'Menu buffet com 30% sinal',
          validaAte: new Date(Date.now() + 7 * 86_400_000).toISOString(),
        })
        .expect(201);
      const propostaId = resProp.body.id;

      // 4. Aceite da proposta gerando contratação
      const resAceite = await http()
        .post(`/propostas/${propostaId}/aceitar`)
        .set(auth(tokenOrg))
        .expect(200);
      const contratacaoId = resAceite.body.id;

      // 5. Pagar sinal -> contratação ATIVA
      const resSinal = await http()
        .post(`/contratacoes/${contratacaoId}/pagar-sinal`)
        .set(auth(tokenOrg))
        .send({ forma: 'PIX' })
        .expect(200);
      expect(resSinal.body.status).toBe(StatusContratacao.ATIVA);

      // 6. Verificar que foi criado bloqueio automático com origem CONTRATACAO
      const bloqueioAutomatico = await prisma.bloqueioAgenda.findFirst({
        where: { perfilFornecedorId: perfilFornAId, contratacaoId },
      });
      expect(bloqueioAutomatico).not.toBeNull();
      expect(bloqueioAutomatico?.origem).toBe(OrigemBloqueioAgenda.CONTRATACAO);

      // 7. Fornecedor A não pode deletar manualmente bloqueio de CONTRATACAO -> 400
      await http()
        .delete(`/fornecedores/me/agenda/${bloqueioAutomatico!.id}`)
        .set(auth(tokenFornA))
        .expect(400);

      // 8. Cancelar contratação -> remove bloqueio automaticamente
      await http()
        .post(`/contratacoes/${contratacaoId}/cancelar`)
        .set(auth(tokenOrg))
        .send({ motivo: 'Mudança de planos' })
        .expect(200);

      const bloqueioAposCancelamento = await prisma.bloqueioAgenda.findFirst({
        where: { perfilFornecedorId: perfilFornAId, contratacaoId },
      });
      expect(bloqueioAposCancelamento).toBeNull();
    });

    it('disponibilidade pública (GET /fornecedores/:id/disponibilidade?mes=YYYY-MM) nunca vaza motivos nem clientes', async () => {
      const { mes, dia10, dia11 } = mesFuturoInfo(2);

      // Cria bloqueio manual no dia 10 do mês
      await http()
        .post('/fornecedores/me/agenda')
        .set(auth(tokenFornA))
        .send({
          dataInicio: `${dia10}T00:00:00.000Z`,
          dataFim: `${dia10}T23:59:59.999Z`,
          motivo: 'Motivo super confidencial de saúde do fornecedor',
        })
        .expect(201);

      // Consulta pública sem auth
      const resDisp = await http()
        .get(`/fornecedores/${perfilFornAId}/disponibilidade?mes=${mes}`)
        .expect(200);

      expect(resDisp.body.mes).toBe(mes);
      expect(resDisp.body.diasOcupados).toContain(dia10);
      expect(resDisp.body.diasLivres).toContain(dia11);

      // Verifica formato dos itens do array dias
      const dia10Resp = resDisp.body.dias.find((d: any) => d.data === dia10);
      expect(dia10Resp).toEqual({ data: dia10, disponivel: false });
      // Nunca vaza o texto do motivo nem qualquer chave privada
      expect(JSON.stringify(resDisp.body)).not.toContain('confidencial');
      expect(JSON.stringify(resDisp.body)).not.toContain('motivo');
    });

    it('marketplace esconde fornecedor em data bloqueada e POST /solicitacoes rejeita com 409', async () => {
      const diaBloqueado = diaFuturoIso(50);

      // Bloqueia data futura para Fornecedor A
      await http()
        .post('/fornecedores/me/agenda')
        .set(auth(tokenFornA))
        .send({
          dataInicio: `${diaBloqueado}T00:00:00.000Z`,
          dataFim: `${diaBloqueado}T23:59:59.999Z`,
          motivo: 'Evento externo',
        })
        .expect(201);

      // 1. Busca no marketplace com ?data=YYYY-MM-DD:
      // Fornecedor A está ocupado, Fornecedor B está livre
      const resBusca = await http()
        .get(`/fornecedores?data=${diaBloqueado}`)
        .set(auth(tokenOrg))
        .expect(200);

      const ids = resBusca.body.dados.map((i: any) => i.id);
      expect(ids).not.toContain(perfilFornAId);
      expect(ids).toContain(perfilFornBId);

      // 2. Organizador cria evento na data bloqueada
      const resEvento = await http()
        .post('/eventos')
        .set(auth(tokenOrg))
        .send({
          nome: 'Festa de Fim de Ano',
          data: `${diaBloqueado}T12:00:00.000Z`,
          municipioId: 3550308,
          convidadosEstimados: 80,
        })
        .expect(201);
      const eventoId = resEvento.body.id;

      // 3. Tentar criar solicitação para Fornecedor A na data bloqueada -> 409 Conflict
      const resSolErro = await http()
        .post('/solicitacoes')
        .set(auth(tokenOrg))
        .send({
          eventoId,
          fornecedorId: perfilFornAId,
          mensagem: 'Quero contratar nessa data',
        })
        .expect(409);

      expect(resSolErro.body.message).toContain('Fornecedor não tem disponibilidade nesta data');
    });
  });

  describe('2. Pacotes de Serviços', () => {
    it('CRUD completo de pacotes em /fornecedores/me/pacotes com limite máximo de 10 pacotes e IDOR', async () => {
      // 1. Criar pacote 1 (Básico)
      const resP1 = await http()
        .post('/fornecedores/me/pacotes')
        .set(auth(tokenFornA))
        .send({
          nome: 'Pacote Básico',
          descricao: 'Coquetel simples com salgados e bebidas',
          precoAPartirDe: 1500,
          convidadosMin: 30,
          convidadosMax: 80,
          itensInclusos: ['Salgados variados', 'Refrigerante e água'],
          ordem: 1,
        })
        .expect(201);

      expect(resP1.body.id).toBeDefined();
      expect(resP1.body.nome).toBe('Pacote Básico');
      expect(Number(resP1.body.precoAPartirDe)).toBe(1500);
      const pacote1Id = resP1.body.id;

      // 2. Listar pacotes do Fornecedor A
      const resLista = await http()
        .get('/fornecedores/me/pacotes')
        .set(auth(tokenFornA))
        .expect(200);
      expect(resLista.body).toHaveLength(1);

      // 3. Fornecedor B tentar ver, editar ou deletar pacote do Fornecedor A -> IDOR 404
      await http()
        .get(`/fornecedores/me/pacotes/${pacote1Id}`)
        .set(auth(tokenFornB))
        .expect(404);

      await http()
        .put(`/fornecedores/me/pacotes/${pacote1Id}`)
        .set(auth(tokenFornB))
        .send({ nome: 'Tentativa Hacker' })
        .expect(404);

      await http()
        .delete(`/fornecedores/me/pacotes/${pacote1Id}`)
        .set(auth(tokenFornB))
        .expect(404);

      // 4. Fornecedor A atualiza seu próprio pacote
      const resUpdate = await http()
        .put(`/fornecedores/me/pacotes/${pacote1Id}`)
        .set(auth(tokenFornA))
        .send({
          nome: 'Pacote Básico Atualizado',
          precoAPartirDe: 1650,
          ativo: false, // inativa o pacote
        })
        .expect(200);

      expect(resUpdate.body.nome).toBe('Pacote Básico Atualizado');
      expect(Number(resUpdate.body.precoAPartirDe)).toBe(1650);
      expect(resUpdate.body.ativo).toBe(false);

      // 5. Teste de limite de 10 pacotes
      // Já criamos 1 pacote, criamos mais 9 (total 10)
      for (let i = 2; i <= 10; i++) {
        await http()
          .post('/fornecedores/me/pacotes')
          .set(auth(tokenFornA))
          .send({
            nome: `Pacote Extra ${i}`,
            descricao: `Descrição pacote ${i}`,
            precoAPartirDe: 1000 + i * 100,
          })
          .expect(201);
      }

      // O 11º pacote deve ser rejeitado com 400 Bad Request
      const resLimite = await http()
        .post('/fornecedores/me/pacotes')
        .set(auth(tokenFornA))
        .send({
          nome: 'Pacote 11 Proibido',
          descricao: 'Estourou o limite',
          precoAPartirDe: 9999,
        })
        .expect(400);
      expect(resLimite.body.message).toContain('Limite máximo de 10 pacotes atingido');

      // 6. Deletar um pacote -> 204
      await http()
        .delete(`/fornecedores/me/pacotes/${pacote1Id}`)
        .set(auth(tokenFornA))
        .expect(204);

      // Agora tem 9 pacotes
      const resAposDelete = await http()
        .get('/fornecedores/me/pacotes')
        .set(auth(tokenFornA))
        .expect(200);
      expect(resAposDelete.body).toHaveLength(9);
    });

    it('listagem pública /fornecedores/:id/pacotes só retorna ativos, e marketplace expõe precoAPartirDe com filtro precoMax', async () => {
      // Criar pacotes para Fornecedor A:
      // Pacote A1: preco 3000 (ativo)
      await http()
        .post('/fornecedores/me/pacotes')
        .set(auth(tokenFornA))
        .send({
          nome: 'Pacote Premium',
          descricao: 'Menu completo 5 pratos',
          precoAPartirDe: 3000,
          ativo: true,
          ordem: 2,
        })
        .expect(201);

      // Pacote A2: preco 2000 (ativo) - este é o menor ativo!
      const resA2 = await http()
        .post('/fornecedores/me/pacotes')
        .set(auth(tokenFornA))
        .send({
          nome: 'Pacote Standard',
          descricao: 'Menu 3 pratos',
          precoAPartirDe: 2000,
          ativo: true,
          ordem: 1,
        })
        .expect(201);

      // Pacote A3: preco 1000 (INATIVO)
      await http()
        .post('/fornecedores/me/pacotes')
        .set(auth(tokenFornA))
        .send({
          nome: 'Pacote Promocional Esgotado',
          descricao: 'Não disponível',
          precoAPartirDe: 1000,
          ativo: false,
          ordem: 0,
        })
        .expect(201);

      // Pacote Fornecedor B: preco 4500 (ativo)
      await http()
        .post('/fornecedores/me/pacotes')
        .set(auth(tokenFornB))
        .send({
          nome: 'Mesa de Doces Nobres',
          descricao: '1000 doces finos',
          precoAPartirDe: 4500,
          ativo: true,
          ordem: 1,
        })
        .expect(201);

      // 1. Listagem pública de pacotes do Fornecedor A:
      // Deve retornar apenas os 2 ativos (Standard e Premium), ignorando o inativo de 1000
      const resPubPacotes = await http()
        .get(`/fornecedores/${perfilFornAId}/pacotes`)
        .expect(200);

      expect(resPubPacotes.body).toHaveLength(2);
      expect(resPubPacotes.body[0].nome).toBe('Pacote Standard');
      expect(resPubPacotes.body[1].nome).toBe('Pacote Premium');

      // 2. Perfil público do Fornecedor A (GET /fornecedores/:id): precoAPartirDe = 2000
      const resPerfilPub = await http()
        .get(`/fornecedores/${perfilFornAId}`)
        .set(auth(tokenOrg))
        .expect(200);
      expect(resPerfilPub.body.precoAPartirDe).toBe(2000);

      // 3. Marketplace (GET /fornecedores):
      // precoAPartirDe do Fornecedor A é 2000; do Fornecedor B é 4500
      const resMarket = await http()
        .get('/fornecedores')
        .set(auth(tokenOrg))
        .expect(200);

      const fornA = resMarket.body.dados.find((i: any) => i.id === perfilFornAId);
      const fornB = resMarket.body.dados.find((i: any) => i.id === perfilFornBId);
      expect(fornA.precoAPartirDe).toBe(2000);
      expect(fornB.precoAPartirDe).toBe(4500);

      // 4. Filtro precoMax no marketplace:
      // precoMax=2500 deve incluir Fornecedor A (2000 <= 2500), mas excluir Fornecedor B (4500 > 2500)
      const resFiltroPreco = await http()
        .get('/fornecedores?precoMax=2500')
        .set(auth(tokenOrg))
        .expect(200);

      const idsFiltro = resFiltroPreco.body.dados.map((i: any) => i.id);
      expect(idsFiltro).toContain(perfilFornAId);
      expect(idsFiltro).not.toContain(perfilFornBId);

      // 5. Criar solicitação vinculando pacoteId:
      const resEvento = await http()
        .post('/eventos')
        .set(auth(tokenOrg))
        .send({
          nome: 'Festa com Pacote',
          data: `${diaFuturoIso(70)}T12:00:00.000Z`,
          municipioId: 3550308,
          convidadosEstimados: 50,
        })
        .expect(201);
      const eventoId = resEvento.body.id;

      // Pacote A2 pertence ao Fornecedor A -> sucesso
      const resSolComPacote = await http()
        .post('/solicitacoes')
        .set(auth(tokenOrg))
        .send({
          eventoId,
          fornecedorId: perfilFornAId,
          pacoteId: resA2.body.id,
          mensagem: 'Quero exatamente o Pacote Standard',
        })
        .expect(201);
      expect(resSolComPacote.body.pacoteId).toBe(resA2.body.id);

      // Tentar usar pacote de outro fornecedor para este fornecedor -> 404
      const resPacoteB = await prisma.pacote.findFirst({ where: { perfilFornecedorId: perfilFornBId } });
      await http()
        .post('/solicitacoes')
        .set(auth(tokenOrg))
        .send({
          eventoId,
          fornecedorId: perfilFornAId,
          pacoteId: resPacoteB!.id,
          mensagem: 'Pacote errado',
        })
        .expect(404);
    });
  });
});
