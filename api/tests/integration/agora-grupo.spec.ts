import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import {
  ModoPedidoAgora,
  PerfilUsuario,
  StatusAprovacaoFornecedor,
  StatusChamadoAgora,
  StatusPedidoAgora,
} from '../../src/generated/prisma/client';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';

describe('Combina Agora — Pedido Aberto, Link da Galera, Avaliação e Selos (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let tokenCliente: string;
  let clienteUsuarioId: string;

  let tokenFornecedor1: string;
  let fornecedor1PerfilId: string;
  let fornecedor1UsuarioId: string;

  let tokenFornecedor2: string;
  let fornecedor2PerfilId: string;
  let fornecedor2UsuarioId: string;

  let tokenAdmin: string;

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

  const timestamp = () => `${Date.now()}-${Math.floor(Math.random() * 1000000)}`;

  beforeEach(async () => {
    const ts = timestamp();

    // 1. Cadastra Cliente (Organizador)
    const emailCli = `cli-${ts}@teste.com`;
    const resCli = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Cliente Agora',
      email: emailCli,
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
      aceiteTermosVersao: '1.0',
    });
    tokenCliente = resCli.body.accessToken;
    const userCli = await prisma.usuario.findUnique({ where: { email: emailCli } });
    clienteUsuarioId = userCli!.id;

    // 2. Admin
    const emailAdm = `adm-${ts}@teste.com`;
    const senhaHashAdmin = await gerarHashSenha('SenhaAdminForte123!');
    await prisma.usuario.create({
      data: {
        nome: 'Admin Master',
        email: emailAdm,
        senhaHash: senhaHashAdmin,
        perfil: 'ADMIN',
      },
    });
    const resLoginAdm = await request(app.getHttpServer()).post('/auth/login').send({
      email: emailAdm,
      senha: 'SenhaAdminForte123!',
    });
    tokenAdmin = resLoginAdm.body.accessToken;

    // 3. Fornecedor 1
    const emailForn1 = `forn1-${ts}@teste.com`;
    const resF1 = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Fornecedor Um',
      email: emailForn1,
      senha: 'SenhaSegura123!',
      perfil: 'FORNECEDOR',
      aceiteTermosVersao: '1.0',
    });
    tokenFornecedor1 = resF1.body.accessToken;
    const userF1 = await prisma.usuario.findUnique({ where: { email: emailForn1 } });
    fornecedor1UsuarioId = userF1!.id;

    const resPerfil1 = await request(app.getHttpServer())
      .put('/fornecedores/meu-perfil')
      .set('Authorization', `Bearer ${tokenFornecedor1}`)
      .send({
        nomeComercial: 'Pizzaria Forno a Lenha',
        descricao: 'Pizzas artesanais rápidas',
        municipioId: 3509502,
      });
    fornecedor1PerfilId = resPerfil1.body.id;

    // Aprova Fornecedor 1
    await prisma.perfilFornecedor.update({
      where: { id: fornecedor1PerfilId },
      data: { statusAprovacao: StatusAprovacaoFornecedor.APROVADO },
    });
    // Ativa disponibilidade no Agora
    await prisma.disponibilidadeAgora.upsert({
      where: { perfilFornecedorId: fornecedor1PerfilId },
      update: {
        aberto: true,
        abertoAte: new Date(Date.now() + 4 * 60 * 60 * 1000),
      },
      create: {
        perfilFornecedorId: fornecedor1PerfilId,
        aberto: true,
        abertoAte: new Date(Date.now() + 4 * 60 * 60 * 1000),
        raioKm: 15,
        capacidadePedidosSimultaneos: 5,
        entrega: true,
        retirada: true,
        taxaEntrega: 5.0,
      },
    });

    // 4. Fornecedor 2
    const emailForn2 = `forn2-${ts}@teste.com`;
    const resF2 = await request(app.getHttpServer()).post('/auth/cadastro').send({
      nome: 'Fornecedor Dois',
      email: emailForn2,
      senha: 'SenhaSegura123!',
      perfil: 'FORNECEDOR',
      aceiteTermosVersao: '1.0',
    });
    tokenFornecedor2 = resF2.body.accessToken;
    const userF2 = await prisma.usuario.findUnique({ where: { email: emailForn2 } });
    fornecedor2UsuarioId = userF2!.id;

    const resPerfil2 = await request(app.getHttpServer())
      .put('/fornecedores/meu-perfil')
      .set('Authorization', `Bearer ${tokenFornecedor2}`)
      .send({
        nomeComercial: 'Hambúrguer & Cia',
        descricao: 'Lanches e porções',
        municipioId: 3509502,
      });
    fornecedor2PerfilId = resPerfil2.body.id;

    // Aprova Fornecedor 2
    await prisma.perfilFornecedor.update({
      where: { id: fornecedor2PerfilId },
      data: { statusAprovacao: StatusAprovacaoFornecedor.APROVADO },
    });
    // Ativa disponibilidade no Agora
    await prisma.disponibilidadeAgora.upsert({
      where: { perfilFornecedorId: fornecedor2PerfilId },
      update: {
        aberto: true,
        abertoAte: new Date(Date.now() + 4 * 60 * 60 * 1000),
      },
      create: {
        perfilFornecedorId: fornecedor2PerfilId,
        aberto: true,
        abertoAte: new Date(Date.now() + 4 * 60 * 60 * 1000),
        raioKm: 15,
        capacidadePedidosSimultaneos: 5,
        entrega: true,
        retirada: true,
        taxaEntrega: 7.0,
      },
    });
  });

  describe('1. Chamado Aberto com dois fornecedores concorrentes', () => {
    it('cria chamado, valida orçamento máximo e fecha com concorrência simultânea (o primeiro vence)', async () => {
      // 1. Cliente cria chamado para os 2 fornecedores abertos
      const resCriar = await request(app.getHttpServer())
        .post('/agora/chamados')
        .set('Authorization', `Bearer ${tokenCliente}`)
        .send({
          texto: 'Comida e bebidas para 8 pessoas agora à noite',
          categorias: ['COMIDA', 'BEBIDA'],
          numeroPessoas: 8,
          orcamentoMaximo: 200.0,
          fornecedorIds: [fornecedor1PerfilId, fornecedor2PerfilId],
        });

      expect(resCriar.status).toBe(201);
      const chamadoId = resCriar.body.id;
      expect(chamadoId).toBeDefined();
      expect(resCriar.body.status).toBe('ABERTO');
      expect(resCriar.body.respostas).toHaveLength(2);

      // 2. Fornecedor 1 lista chamados
      const resListaF1 = await request(app.getHttpServer())
        .get('/agora/fornecedor/chamados')
        .set('Authorization', `Bearer ${tokenFornecedor1}`);

      expect(resListaF1.status).toBe(200);
      const achouF1 = resListaF1.body.some((r: any) => r.chamadoId === chamadoId);
      expect(achouF1).toBe(true);

      // 3. Fornecedor 1 tenta responder com valor acima do orçamento máximo (250 > 200) -> 400
      const resAcimaOrcamento = await request(app.getHttpServer())
        .post(`/agora/fornecedor/chamados/${chamadoId}/responder`)
        .set('Authorization', `Bearer ${tokenFornecedor1}`)
        .send({ valor: 250.0 });

      expect(resAcimaOrcamento.status).toBe(400);

      // 4. Concorrência: os 2 fornecedores respondem quase simultaneamente dentro do orçamento
      const [resF1, resF2] = await Promise.all([
        request(app.getHttpServer())
          .post(`/agora/fornecedor/chamados/${chamadoId}/responder`)
          .set('Authorization', `Bearer ${tokenFornecedor1}`)
          .send({ valor: 180.0 }),
        request(app.getHttpServer())
          .post(`/agora/fornecedor/chamados/${chamadoId}/responder`)
          .set('Authorization', `Bearer ${tokenFornecedor2}`)
          .send({ valor: 190.0 }),
      ]);

      const statuses = [resF1.status, resF2.status];
      // Exatamente um vence (200) e o outro falha (409)
      expect(statuses).toContain(200);
      expect(statuses).toContain(409);

      const resVencedor = resF1.status === 200 ? resF1 : resF2;
      expect(resVencedor.body.sucesso).toBe(true);
      expect(resVencedor.body.pedidoId).toBeDefined();
      expect(resVencedor.body.status).toBe('ATENDIDO');

      // 5. Verifica no banco que o chamado foi atendido e o PedidoAgora foi gerado com status ACEITO
      const chamadoDb = await prisma.chamadoAgora.findUnique({
        where: { id: chamadoId },
        include: { pedidosGerados: true },
      });

      expect(chamadoDb?.status).toBe(StatusChamadoAgora.ATENDIDO);
      expect(chamadoDb?.fornecedorVencedorId).toBeDefined();
      expect(chamadoDb?.pedidosGerados).toHaveLength(1);
      expect(chamadoDb?.pedidosGerados[0].status).toBe(StatusPedidoAgora.ACEITO);
    });
  });

  describe('2. Convite Público do Link da Galera de ponta a ponta', () => {
    it('cria grupo com empresa, convidados entram sem login, votam, confirmam presença e organizador vê resumo', async () => {
      // 1. Organizador cria o grupo
      const resCriarGrupo = await request(app.getHttpServer())
        .post('/agora/grupos')
        .set('Authorization', `Bearer ${tokenCliente}`)
        .send({
          titulo: 'Happy Hour do Time de Dev',
          prazoVotacaoMin: 30,
          empresa: true,
          nomeEmpresa: 'Startup Inovadora',
          limitePorPessoa: 45.0,
          opcoes: [fornecedor1PerfilId, fornecedor2PerfilId],
        });

      expect(resCriarGrupo.status).toBe(201);
      const { id: grupoId, codigo } = resCriarGrupo.body;
      expect(codigo).toBeDefined();

      // 2. Convidado sem conta consulta convite público (sem PII e sem meuParticipante)
      const resPublico = await request(app.getHttpServer()).get(`/agora/convite/${codigo}`);
      expect(resPublico.status).toBe(200);
      expect(resPublico.body.titulo).toBe('Happy Hour do Time de Dev');
      expect(resPublico.body.empresa).toBe(true);
      expect(resPublico.body.nomeEmpresa).toBe('Startup Inovadora');
      expect(resPublico.body.opcoes).toHaveLength(2);
      expect(resPublico.body.participantes).toEqual([]);
      expect(resPublico.body).not.toHaveProperty('meuParticipante');

      // 3. Convidado 1 entra no grupo pelo link
      const resEntrar1 = await request(app.getHttpServer())
        .post(`/agora/convite/${codigo}/entrar`)
        .send({ apelido: 'Mariana' });

      expect(resEntrar1.status).toBe(201);
      const tokenMariana = resEntrar1.body.tokenParticipante;
      const participanteMarianaId = resEntrar1.body.participanteId;
      expect(tokenMariana).toBeDefined();

      // 4. Mariana vota na opção 1 usando o token de participante no header
      const resVoto = await request(app.getHttpServer())
        .post(`/agora/convite/${codigo}/voto`)
        .set('x-participante', tokenMariana)
        .send({ opcao: fornecedor1PerfilId });

      expect(resVoto.status).toBe(200);
      expect(resVoto.body.sucesso).toBe(true);

      // 5. Mariana confirma presença e diz sua preferência
      const resPresenca = await request(app.getHttpServer())
        .post(`/agora/convite/${codigo}/presenca`)
        .set('x-participante', tokenMariana)
        .send({
          resposta: 'VOU',
          preferencia: 'Bebida sem álcool',
        });

      expect(resPresenca.status).toBe(200);

      // 5b. Consulta pública com X-Participante válido devolve meuParticipante completo (id, apelido, presença, preferência e voto)
      const resComToken = await request(app.getHttpServer())
        .get(`/agora/convite/${codigo}`)
        .set('X-Participante', tokenMariana);

      expect(resComToken.status).toBe(200);
      const opcao1Id = resComToken.body.opcoes.find(
        (o: any) => o.perfilFornecedorId === fornecedor1PerfilId,
      )?.id;
      expect(resComToken.body.meuParticipante).toEqual({
        id: participanteMarianaId,
        apelido: 'Mariana',
        presenca: 'VOU',
        preferencia: 'Bebida sem álcool',
        opcaoVotadaId: opcao1Id,
      });
      expect(resComToken.body.meuParticipante).not.toHaveProperty('tokenHash');

      // 6. Organizador consulta o grupo e visualiza criadoEm, confirmações e votos
      const resGrupoOrg = await request(app.getHttpServer())
        .get(`/agora/grupos/${grupoId}`)
        .set('Authorization', `Bearer ${tokenCliente}`);

      expect(resGrupoOrg.status).toBe(200);
      expect(typeof resGrupoOrg.body.criadoEm).toBe('string');
      expect(Number.isNaN(Date.parse(resGrupoOrg.body.criadoEm))).toBe(false);
      expect(resGrupoOrg.body.totalConfirmados).toBe(1);
      const partMariana = resGrupoOrg.body.participantes.find((p: any) => p.apelido === 'Mariana');
      expect(partMariana).toBeDefined();
      expect(partMariana.presenca).toBe('VOU');
      expect(partMariana.preferencia).toBe('Bebida sem álcool');
      expect(Number.isNaN(Date.parse(partMariana.criadoEm))).toBe(false);

      // 7. Organizador atualiza divisão da conta marcando que Mariana já acertou
      const resDivisao = await request(app.getHttpServer())
        .patch(`/agora/grupos/${grupoId}/divisao`)
        .set('Authorization', `Bearer ${tokenCliente}`)
        .send({
          itens: [
            {
              participanteId: partMariana.id,
              valor: 45.0,
              acertou: true,
            },
          ],
        });

      expect(resDivisao.status).toBe(200);

      // 8. Organizador obtém o resumo para reembolso da empresa
      const resReembolso = await request(app.getHttpServer())
        .get(`/agora/grupos/${grupoId}/resumo-reembolso`)
        .set('Authorization', `Bearer ${tokenCliente}`);

      expect(resReembolso.status).toBe(200);
      expect(resReembolso.body.nomeEmpresa).toBe('Startup Inovadora');
      expect(resReembolso.body.totalConfirmados).toBe(1);
      expect(resReembolso.body.participantesConfirmados).toContain('Mariana');
    });
  });

  describe('3. Isolamento de segurança: token de outro grupo não funciona', () => {
    it('rejeita ações se o token de participante pertencer a outro grupo (403 Forbidden)', async () => {
      // 1. Cria Grupo A
      const resGA = await request(app.getHttpServer())
        .post('/agora/grupos')
        .set('Authorization', `Bearer ${tokenCliente}`)
        .send({
          titulo: 'Grupo A',
          prazoVotacaoMin: 20,
        });
      const codigoA = resGA.body.codigo;

      // 2. Cria Grupo B
      const resGB = await request(app.getHttpServer())
        .post('/agora/grupos')
        .set('Authorization', `Bearer ${tokenCliente}`)
        .send({
          titulo: 'Grupo B',
          prazoVotacaoMin: 20,
        });
      const codigoB = resGB.body.codigo;

      // 3. Participante entra no Grupo A e recebe token
      const resEntrarA = await request(app.getHttpServer())
        .post(`/agora/convite/${codigoA}/entrar`)
        .send({ apelido: 'Invasor' });
      const tokenA = resEntrarA.body.tokenParticipante;

      // 4. Tenta votar no Grupo B usando o token do Grupo A -> 403 Forbidden
      const resVotoInvalido = await request(app.getHttpServer())
        .post(`/agora/convite/${codigoB}/voto`)
        .set('x-participante', tokenA)
        .send({ opcao: fornecedor1PerfilId });

      expect(resVotoInvalido.status).toBe(403);
      expect(resVotoInvalido.body.message).toContain('outro grupo');

      // 5. Tenta registrar presença no Grupo B usando o token do Grupo A -> 403 Forbidden
      const resPresencaInvalida = await request(app.getHttpServer())
        .post(`/agora/convite/${codigoB}/presenca`)
        .set('x-participante', tokenA)
        .send({ resposta: 'VOU' });

      expect(resPresencaInvalida.status).toBe(403);
      expect(resPresencaInvalida.body.message).toContain('outro grupo');

      // 6. Divisão do Grupo B não pode alterar participante do Grupo A (IDOR) -> 404
      const resGrupoA = await request(app.getHttpServer())
        .get(`/agora/grupos/${resGA.body.id}`)
        .set('Authorization', `Bearer ${tokenCliente}`);
      const invasor = resGrupoA.body.participantes.find((p: any) => p.apelido === 'Invasor');
      expect(invasor).toBeDefined();

      const resDivisaoCruzada = await request(app.getHttpServer())
        .patch(`/agora/grupos/${resGB.body.id}/divisao`)
        .set('Authorization', `Bearer ${tokenCliente}`)
        .send({ itens: [{ participanteId: invasor.id, valor: 1, acertou: true }] });
      expect(resDivisaoCruzada.status).toBe(404);

      const resGrupoADepois = await request(app.getHttpServer())
        .get(`/agora/grupos/${resGA.body.id}`)
        .set('Authorization', `Bearer ${tokenCliente}`);
      const invasorDepois = resGrupoADepois.body.participantes.find((p: any) => p.apelido === 'Invasor');
      expect(invasorDepois.acertou).not.toBe(true);
    });

    it('GET /agora/convite/:codigo com token de outro grupo ou inválido responde 200 sem meuParticipante e sem vazar erro', async () => {
      const resGA = await request(app.getHttpServer())
        .post('/agora/grupos')
        .set('Authorization', `Bearer ${tokenCliente}`)
        .send({ titulo: 'Grupo Alfa', prazoVotacaoMin: 20 });
      const resGB = await request(app.getHttpServer())
        .post('/agora/grupos')
        .set('Authorization', `Bearer ${tokenCliente}`)
        .send({ titulo: 'Grupo Beta', prazoVotacaoMin: 20 });

      const codigoA = resGA.body.codigo;
      const codigoB = resGB.body.codigo;

      const resEntrarA = await request(app.getHttpServer())
        .post(`/agora/convite/${codigoA}/entrar`)
        .send({ apelido: 'Carlos' });
      const tokenA = resEntrarA.body.tokenParticipante;

      // Sem cabeçalho
      const resSemToken = await request(app.getHttpServer()).get(`/agora/convite/${codigoB}`);
      expect(resSemToken.status).toBe(200);
      expect(resSemToken.body).not.toHaveProperty('meuParticipante');

      // Token válido do Grupo A usado no Grupo B: responde igual (sem meuParticipante, sem erro)
      const resOutroGrupo = await request(app.getHttpServer())
        .get(`/agora/convite/${codigoB}`)
        .set('X-Participante', tokenA);
      expect(resOutroGrupo.status).toBe(200);
      expect(resOutroGrupo.body).not.toHaveProperty('meuParticipante');
      expect(resOutroGrupo.body).toEqual(resSemToken.body);

      // Token inválido qualquer: responde igual (sem meuParticipante, sem erro)
      const resInvalido = await request(app.getHttpServer())
        .get(`/agora/convite/${codigoB}`)
        .set('X-Participante', 'token-invalido-qualquer-123');
      expect(resInvalido.status).toBe(200);
      expect(resInvalido.body).not.toHaveProperty('meuParticipante');
      expect(resInvalido.body).toEqual(resSemToken.body);

      // Token expirado (> 48h após expiraEm): responde 200 sem meuParticipante
      await prisma.grupoAgora.update({
        where: { id: resGA.body.id },
        data: { expiraEm: new Date(Date.now() - 49 * 60 * 60 * 1000) },
      });
      const resExpirado = await request(app.getHttpServer())
        .get(`/agora/convite/${codigoA}`)
        .set('X-Participante', tokenA);
      expect(resExpirado.status).toBe(200);
      expect(resExpirado.body).not.toHaveProperty('meuParticipante');
    });
  });

  describe('4. Avaliação de 10 segundos & Duplo-Cego', () => {
    it('mantém avaliação oculta até que ambas as partes avaliem, revelando as duas em seguida', async () => {
      // 1. Cria um PedidoAgora diretamente no banco com status CONCLUIDO
      const pedido = await prisma.pedidoAgora.create({
        data: {
          clienteId: clienteUsuarioId,
          perfilFornecedorId: fornecedor1PerfilId,
          modo: ModoPedidoAgora.ENTREGA,
          status: StatusPedidoAgora.CONCLUIDO,
          subtotal: 100.0,
          taxaEntrega: 5.0,
          total: 105.0,
          itens: {
            create: {
              nome: 'Pizza Margherita',
              quantidade: 2,
              precoUnitario: 50.0,
              subtotal: 100.0,
            },
          },
        },
      });

      // 2. Cliente avalia primeiro com etiquetas permitidas de cliente
      const resAvalCliente = await request(app.getHttpServer())
        .post(`/agora/pedidos/${pedido.id}/avaliar`)
        .set('Authorization', `Bearer ${tokenCliente}`)
        .send({
          nota: 5,
          etiquetas: ['PONTUAL', 'QUENTINHA', 'BEM_EMBALADO'],
          comentario: 'Chegou rápido e muito saborosa!',
        });

      expect(resAvalCliente.status).toBe(200);
      expect(resAvalCliente.body.revelada).toBe(false);

      // Checa no banco: primeira avaliação NÃO revelada
      const avalCliDb = await prisma.avaliacaoAgora.findUnique({
        where: {
          pedidoId_autorId: {
            pedidoId: pedido.id,
            autorId: clienteUsuarioId,
          },
        },
      });
      expect(avalCliDb?.revelada).toBe(false);
      expect(avalCliDb?.reveladaEm).toBeNull();

      // 3. Fornecedor avalia em seguida com etiquetas permitidas de fornecedor
      const resAvalFornecedor = await request(app.getHttpServer())
        .post(`/agora/pedidos/${pedido.id}/avaliar`)
        .set('Authorization', `Bearer ${tokenFornecedor1}`)
        .send({
          nota: 5,
          etiquetas: ['EDUCADO', 'PAGOU_CERTINHO'],
          comentario: 'Cliente excelente e pontual!',
        });

      expect(resAvalFornecedor.status).toBe(200);
      expect(resAvalFornecedor.body.revelada).toBe(true);

      // 4. Agora as DUAS avaliações foram reveladas
      const avaliacoesDb = await prisma.avaliacaoAgora.findMany({
        where: { pedidoId: pedido.id },
      });

      expect(avaliacoesDb).toHaveLength(2);
      expect(avaliacoesDb[0].revelada).toBe(true);
      expect(avaliacoesDb[0].reveladaEm).not.toBeNull();
      expect(avaliacoesDb[1].revelada).toBe(true);
      expect(avaliacoesDb[1].reveladaEm).not.toBeNull();
    });
  });

  describe('5. Avaliação dos Itens (Adendo f8-07)', () => {
    it('valida IDOR (item não comprado), duplo-cego, agregados e resposta no painel do fornecedor', async () => {
      // 1. Cria 2 itens no cardápio do fornecedor 1 e 1 item no fornecedor 2
      const itemF1A = await prisma.itemAgora.create({
        data: {
          perfilFornecedorId: fornecedor1PerfilId,
          nome: 'Pizza Calabresa Especial',
          preco: 55.0,
          categoria: 'COMIDA',
        },
      });

      const itemF1B = await prisma.itemAgora.create({
        data: {
          perfilFornecedorId: fornecedor1PerfilId,
          nome: 'Refrigerante 2L',
          preco: 12.0,
          categoria: 'BEBIDA',
        },
      });

      const itemF2Outro = await prisma.itemAgora.create({
        data: {
          perfilFornecedorId: fornecedor2PerfilId,
          nome: 'Hambúrguer Artesanal',
          preco: 35.0,
          categoria: 'COMIDA',
        },
      });

      // 2. Cria um PedidoAgora CONCLUÍDO contendo apenas o itemF1A
      const pedido = await prisma.pedidoAgora.create({
        data: {
          clienteId: clienteUsuarioId,
          perfilFornecedorId: fornecedor1PerfilId,
          modo: ModoPedidoAgora.ENTREGA,
          status: StatusPedidoAgora.CONCLUIDO,
          subtotal: 55.0,
          taxaEntrega: 5.0,
          total: 60.0,
          itens: {
            create: {
              itemAgoraId: itemF1A.id,
              nome: itemF1A.nome,
              quantidade: 1,
              precoUnitario: 55.0,
              subtotal: 55.0,
            },
          },
        },
      });

      // 3. IDOR: cliente tenta avaliar itemF2Outro ou itemF1B que NÃO estavam neste pedido -> 400
      const resIdor = await request(app.getHttpServer())
        .post(`/agora/pedidos/${pedido.id}/avaliar-itens`)
        .set('Authorization', `Bearer ${tokenCliente}`)
        .send({
          itens: [
            {
              alvoId: itemF2Outro.id,
              nota: 5,
              comentario: 'Gostei muito!',
            },
          ],
        });

      expect(resIdor.status).toBe(400);
      expect(JSON.stringify(resIdor.body)).toContain('não pertence a este pedido');

      // 4. Avalia com sucesso o item comprado (com nota crítica 2 para testar notificação)
      const resAvalItem = await request(app.getHttpServer())
        .post(`/agora/pedidos/${pedido.id}/avaliar-itens`)
        .set('Authorization', `Bearer ${tokenCliente}`)
        .send({
          itens: [
            {
              alvoId: itemF1A.id,
              nota: 2,
              comentario: 'Massa um pouco crua por dentro.',
            },
          ],
        });

      expect(resAvalItem.status).toBe(200);
      expect(resAvalItem.body.totalAvaliados).toBe(1);

      // 5. Notificação de crítica AVALIACAO_ITEM_CRITICA gerada para o fornecedor
      const notificacaoCritica = await prisma.notificacao.findFirst({
        where: {
          usuarioId: fornecedor1UsuarioId,
          tipo: 'AVALIACAO_ITEM_CRITICA',
        },
      });
      expect(notificacaoCritica).toBeDefined();

      // 6. Duplo-cego: como a avaliação geral do pedido ainda não foi feita/revelada,
      // o painel do fornecedor não deve expor comentários ocultos
      const resPainelAntes = await request(app.getHttpServer())
        .get('/fornecedor/avaliacoes-itens')
        .set('Authorization', `Bearer ${tokenFornecedor1}`);

      expect(resPainelAntes.status).toBe(200);
      expect(resPainelAntes.body.comentarios).toHaveLength(0);

      // 7. Ambas as partes avaliam o pedido geral -> revelam as avaliações mútuas
      await request(app.getHttpServer())
        .post(`/agora/pedidos/${pedido.id}/avaliar`)
        .set('Authorization', `Bearer ${tokenCliente}`)
        .send({ nota: 3, etiquetas: ['BEM_EMBALADO'] });

      await request(app.getHttpServer())
        .post(`/agora/pedidos/${pedido.id}/avaliar`)
        .set('Authorization', `Bearer ${tokenFornecedor1}`)
        .send({ nota: 5, etiquetas: ['EDUCADO'] });

      // 8. Agora o painel do fornecedor revela a avaliação do item e comentários com nome formatado
      const resPainelDepois = await request(app.getHttpServer())
        .get('/fornecedor/avaliacoes-itens')
        .set('Authorization', `Bearer ${tokenFornecedor1}`);

      expect(resPainelDepois.status).toBe(200);
      expect(resPainelDepois.body.comentarios).toHaveLength(1);
      const com = resPainelDepois.body.comentarios[0];
      expect(com.item.id).toBe(itemF1A.id);
      expect(com.nota).toBe(2);
      expect(com.comentario).toBe('Massa um pouco crua por dentro.');
      expect(com.autorNome).toBe('Cliente A.');

      // 9. IDOR: Fornecedor 2 tenta responder comentário de item do Fornecedor 1 -> 403 Forbidden
      const resResponderIdor = await request(app.getHttpServer())
        .post(`/fornecedor/avaliacoes-itens/${com.id}/responder`)
        .set('Authorization', `Bearer ${tokenFornecedor2}`)
        .send({ resposta: 'Tentativa indevida de outro fornecedor responder.' });

      expect(resResponderIdor.status).toBe(403);
      expect(JSON.stringify(resResponderIdor.body)).toContain('não tem permissão');

      // 10. Fornecedor 1 responde publicamente ao comentário com sucesso
      const resResponder = await request(app.getHttpServer())
        .post(`/fornecedor/avaliacoes-itens/${com.id}/responder`)
        .set('Authorization', `Bearer ${tokenFornecedor1}`)
        .send({ resposta: 'Pedimos sinceras desculpas! Vamos ajustar o tempo de forno imediatamente.' });

      expect(resResponder.status).toBe(200);
      expect(resResponder.body.sucesso).toBe(true);

      // Tenta responder novamente à mesma avaliação -> 409 Conflict
      const resResponderRepetido = await request(app.getHttpServer())
        .post(`/fornecedor/avaliacoes-itens/${com.id}/responder`)
        .set('Authorization', `Bearer ${tokenFornecedor1}`)
        .send({ resposta: 'Segunda resposta não permitida.' });

      expect(resResponderRepetido.status).toBe(409);

      // 11. Agregados públicos do item (para cardápio e vitrine)
      const resAgregados = await request(app.getHttpServer())
        .get(`/agora/itens/${itemF1A.id}/avaliacoes`);

      expect(resAgregados.status).toBe(200);
      expect(resAgregados.body.itemAgoraId).toBe(itemF1A.id);
      expect(resAgregados.body.totalAvaliacoes).toBe(1);
      expect(resAgregados.body.notaMedia).toBe(2.0);
      expect(resAgregados.body.comentariosRecentes).toHaveLength(1);
      expect(resAgregados.body.comentariosRecentes[0].resposta).toContain('tempo de forno');

      // 12. Cardápio do Agora com agregados e ordenação por mais bem avaliados
      const resCardapio = await request(app.getHttpServer())
        .get(`/agora/fornecedores/${fornecedor1PerfilId}/cardapio?ordenacao=mais_bem_avaliados`);

      expect(resCardapio.status).toBe(200);
      // Rota única: { fornecedor, itens }, com os agregados de avaliação em cada item.
      expect(resCardapio.body.fornecedor.id).toBe(fornecedor1PerfilId);
      expect(resCardapio.body.itens).toBeInstanceOf(Array);
      expect(resCardapio.body.itens.length).toBeGreaterThanOrEqual(2);
      expect(resCardapio.body.itens[0]).toHaveProperty('notaMedia');
      expect(resCardapio.body.itens[0]).toHaveProperty('totalAvaliacoes');
      expect(resCardapio.body.itens[0].preco).toMatch(/^\d+\.\d{2}$/);

      // 13. Admin: Moderação pode ocultar avaliação de item abusiva
      const resOcultar = await request(app.getHttpServer())
        .post(`/admin/avaliacoes-itens/${com.id}/ocultar`)
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(resOcultar.status).toBe(200);
      expect(resOcultar.body.sucesso).toBe(true);

      // Com a avaliação ocultada, ela não aparece mais nos agregados públicos
      const resAgregadosAposOcultar = await request(app.getHttpServer())
        .get(`/agora/itens/${itemF1A.id}/avaliacoes`);

      expect(resAgregadosAposOcultar.status).toBe(200);
      expect(resAgregadosAposOcultar.body.totalAvaliacoes).toBe(0);

      // Admin desoculta
      const resDesocultar = await request(app.getHttpServer())
        .post(`/admin/avaliacoes-itens/${com.id}/desocultar`)
        .set('Authorization', `Bearer ${tokenAdmin}`);

      expect(resDesocultar.status).toBe(200);
      expect(resDesocultar.body.sucesso).toBe(true);
    });
  });
});
