import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import {
  CategoriaServico,
  PrismaClient,
  StatusAprovacaoFornecedor,
  StatusEvento,
} from '../../src/generated/prisma/client';
import { limparTabelas, obterPrismaClient } from './setup';

describe('Respostas Rápidas e Modelos de Proposta (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;

  let tokenFornA: string;
  let idFornA: string;
  let perfilFornAId: string;

  let tokenFornB: string;
  let idFornB: string;
  let perfilFornBId: string;

  let tokenOrg: string;
  let idOrg: string;
  let eventoId: string;
  let solicitacaoId: string;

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

    // 1. Cadastra Fornecedor A
    const forna = await cadastrar('Fornecedor Alpha', 'forn_a@teste.com', 'FORNECEDOR');
    tokenFornA = forna.token;
    idFornA = forna.id;

    const perfilA = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: idFornA,
        nomeComercial: 'Buffet Alpha',
        descricao: 'Buffet completo para festas',
        municipioId: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      },
    });
    perfilFornAId = perfilA.id;

    // 2. Cadastra Fornecedor B
    const fornb = await cadastrar('Fornecedor Beta', 'forn_b@teste.com', 'FORNECEDOR');
    tokenFornB = fornb.token;
    idFornB = fornb.id;

    const perfilB = await prisma.perfilFornecedor.create({
      data: {
        usuarioId: idFornB,
        nomeComercial: 'Decorações Beta',
        descricao: 'Decoração temática',
        municipioId: 3550308,
        cidade: 'São Paulo',
        uf: 'SP',
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      },
    });
    perfilFornBId = perfilB.id;

    // 3. Cadastra Organizador e cria Evento com Solicitação para o Fornecedor A
    const org = await cadastrar('Mariana Oliveira', 'mariana@teste.com', 'ORGANIZADOR');
    tokenOrg = org.token;
    idOrg = org.id;

    const servico = await prisma.servico.create({
      data: {
        perfilFornecedorId: perfilFornAId,
        categoria: CategoriaServico.BUFFET,
        titulo: 'Buffet Premium',
        descricao: 'Serviço completo',
      },
    });

    const evento = await prisma.evento.create({
      data: {
        organizadorId: idOrg,
        nome: 'Aniversário da Mariana',
        tipoEvento: 'Aniversário',
        data: new Date('2027-11-20T18:00:00Z'),
        cidade: 'São Paulo',
        uf: 'SP',
        status: StatusEvento.ATIVO,
        convidadosEstimados: 80,
      },
    });
    eventoId = evento.id;

    const solicitacao = await prisma.solicitacao.create({
      data: {
        eventoId: evento.id,
        perfilFornecedorId: perfilFornAId,
        servicoId: servico.id,
        mensagem: 'Gostaria de um orçamento',
      },
    });
    solicitacaoId = solicitacao.id;
  });

  describe('Respostas Rápidas', () => {
    it('deve permitir ao fornecedor criar, listar, atualizar e deletar uma resposta rápida', async () => {
      // Criar
      const rCriar = await http()
        .post('/fornecedor/respostas-rapidas')
        .set(auth(tokenFornA))
        .send({
          titulo: 'Obrigado pelo contato',
          texto: 'Olá, {nome}! Obrigado pelo contato para o seu evento "{evento}".',
        })
        .expect(201);

      expect(rCriar.body.id).toBeDefined();
      expect(rCriar.body.titulo).toBe('Obrigado pelo contato');
      const respostaId = rCriar.body.id;

      // Listar simples (sem solicitacaoId)
      const rListar = await http()
        .get('/fornecedor/respostas-rapidas')
        .set(auth(tokenFornA))
        .expect(200);

      expect(rListar.body.length).toBe(1);
      expect(rListar.body[0].textoProcessado).toBeDefined();

      // Listar com solicitacaoId (substituição de variáveis no servidor)
      const rComSol = await http()
        .get(`/fornecedor/respostas-rapidas?solicitacaoId=${solicitacaoId}`)
        .set(auth(tokenFornA))
        .expect(200);

      expect(rComSol.body.length).toBe(1);
      expect(rComSol.body[0].textoProcessado).toContain('Olá, Mariana!');
      expect(rComSol.body[0].textoProcessado).toContain('Aniversário da Mariana');

      // Atualizar
      const rAtualizar = await http()
        .patch(`/fornecedor/respostas-rapidas/${respostaId}`)
        .set(auth(tokenFornA))
        .send({ titulo: 'Agradecimento Atualizado' })
        .expect(200);

      expect(rAtualizar.body.titulo).toBe('Agradecimento Atualizado');

      // Deletar
      await http()
        .delete(`/fornecedor/respostas-rapidas/${respostaId}`)
        .set(auth(tokenFornA))
        .expect(204);

      const rAposDeletar = await http()
        .get('/fornecedor/respostas-rapidas')
        .set(auth(tokenFornA))
        .expect(200);

      expect(rAposDeletar.body.length).toBe(0);
    });

    it('deve bloquear IDOR: Fornecedor B não pode alterar ou deletar resposta do Fornecedor A', async () => {
      const respA = await prisma.respostaRapida.create({
        data: {
          perfilFornecedorId: perfilFornAId,
          titulo: 'Privada A',
          texto: 'Texto privado do A',
        },
      });

      // Tentativa de update pelo Fornecedor B
      await http()
        .patch(`/fornecedor/respostas-rapidas/${respA.id}`)
        .set(auth(tokenFornB))
        .send({ titulo: 'Hacked' })
        .expect(404);

      // Tentativa de delete pelo Fornecedor B
      await http()
        .delete(`/fornecedor/respostas-rapidas/${respA.id}`)
        .set(auth(tokenFornB))
        .expect(404);
    });

    it('deve limitar a 30 respostas rápidas por fornecedor', async () => {
      // Cria 30 respostas rápidas
      for (let i = 1; i <= 30; i++) {
        await prisma.respostaRapida.create({
          data: {
            perfilFornecedorId: perfilFornAId,
            titulo: `Resp ${i}`,
            texto: `Texto ${i}`,
          },
        });
      }

      // 31ª deve falhar com 400
      const r31 = await http()
        .post('/fornecedor/respostas-rapidas')
        .set(auth(tokenFornA))
        .send({
          titulo: 'Resp 31',
          texto: 'Texto 31',
        })
        .expect(400);

      expect(r31.body.message).toContain('30 respostas rápidas');
    });
  });

  describe('Modelos de Proposta', () => {
    it('deve permitir ao fornecedor criar, listar, atualizar e deletar um modelo de proposta', async () => {
      // Criar modelo
      const rCriar = await http()
        .post('/fornecedor/modelos-proposta')
        .set(auth(tokenFornA))
        .send({
          nome: 'Pacote Básico de Aniversário',
          itensInclusos: 'Salgados, doces e garçons por 4 horas',
          valorBase: 3500.5,
          percentualSinal: 40,
          validadeDias: 15,
          observacoes: 'Bebidas não inclusas.',
        })
        .expect(201);

      expect(rCriar.body.id).toBeDefined();
      expect(rCriar.body.nome).toBe('Pacote Básico de Aniversário');
      const modeloId = rCriar.body.id;

      // Listar modelos
      const rListar = await http()
        .get('/fornecedor/modelos-proposta')
        .set(auth(tokenFornA))
        .expect(200);

      expect(rListar.body.length).toBe(1);
      expect(rListar.body[0].nome).toBe('Pacote Básico de Aniversário');

      // Buscar por ID
      const rBuscar = await http()
        .get(`/fornecedor/modelos-proposta/${modeloId}`)
        .set(auth(tokenFornA))
        .expect(200);

      expect(rBuscar.body.id).toBe(modeloId);

      // Atualizar
      const rAtualizar = await http()
        .patch(`/fornecedor/modelos-proposta/${modeloId}`)
        .set(auth(tokenFornA))
        .send({
          nome: 'Pacote Básico Atualizado',
          valorBase: 3800,
        })
        .expect(200);

      expect(rAtualizar.body.nome).toBe('Pacote Básico Atualizado');

      // Deletar
      await http()
        .delete(`/fornecedor/modelos-proposta/${modeloId}`)
        .set(auth(tokenFornA))
        .expect(204);

      // Confirmar que não existe mais
      await http()
        .get(`/fornecedor/modelos-proposta/${modeloId}`)
        .set(auth(tokenFornA))
        .expect(404);
    });

    it('deve bloquear IDOR: Fornecedor B não pode ler, alterar ou deletar modelo do Fornecedor A', async () => {
      const modA = await prisma.modeloProposta.create({
        data: {
          perfilFornecedorId: perfilFornAId,
          nome: 'Modelo Secreto A',
          itensInclusos: 'Itens de luxo',
          valorBase: 10000,
          percentualSinal: 50,
          validadeDias: 30,
        },
      });

      // Ler
      await http()
        .get(`/fornecedor/modelos-proposta/${modA.id}`)
        .set(auth(tokenFornB))
        .expect(404);

      // Atualizar
      await http()
        .patch(`/fornecedor/modelos-proposta/${modA.id}`)
        .set(auth(tokenFornB))
        .send({ nome: 'Tentativa de Hack' })
        .expect(404);

      // Deletar
      await http()
        .delete(`/fornecedor/modelos-proposta/${modA.id}`)
        .set(auth(tokenFornB))
        .expect(404);
    });

    it('deve limitar a 20 modelos de proposta por fornecedor', async () => {
      for (let i = 1; i <= 20; i++) {
        await prisma.modeloProposta.create({
          data: {
            perfilFornecedorId: perfilFornAId,
            nome: `Modelo ${i}`,
            itensInclusos: `Itens ${i}`,
            valorBase: 1000 + i,
            percentualSinal: 30,
            validadeDias: 7,
          },
        });
      }

      const r21 = await http()
        .post('/fornecedor/modelos-proposta')
        .set(auth(tokenFornA))
        .send({
          nome: 'Modelo 21',
          itensInclusos: 'Itens 21',
          valorBase: 5000,
          percentualSinal: 40,
          validadeDias: 10,
        })
        .expect(400);

      expect(r21.body.message).toContain('20 modelos de proposta');
    });
  });
});
