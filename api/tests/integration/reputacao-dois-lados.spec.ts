import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import {
  EtiquetaAvaliacaoAgora,
  ModoPedidoAgora,
  PapelAvaliacao,
  PerfilUsuario,
  Prisma,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusEvento,
  StatusPedidoAgora,
  StatusProposta,
  StatusSolicitacao,
} from '../../src/generated/prisma/client';
import { gerarHashSenha } from '../../src/shared/utils/senha';
import { cadastrarUsuario } from './helpers';
import { obterPrismaClient } from './setup';

describe('Reputação nos dois sentidos (f11-01) — autorização, soma e privacidade', () => {
  let app: INestApplication;
  const prisma = obterPrismaClient();

  let tokenCliente: string;
  let clienteId: string;

  let tokenOutroCliente: string;

  let tokenFornVinculadoSol: string;
  let fornVinculadoSolPerfilId: string;
  let fornVinculadoSolUsuarioId: string;

  let tokenFornVinculadoAgora: string;
  let fornVinculadoAgoraPerfilId: string;
  let fornVinculadoAgoraUsuarioId: string;

  let tokenFornSemVinculo: string;
  let fornSemVinculoPerfilId: string;

  let tokenAdmin: string;
  let municipioSpId: number;

  async function criarFornecedorAprovado(email: string, nome: string) {
    const cad = await cadastrarUsuario(app, {
      nome,
      email,
      perfil: 'FORNECEDOR',
    });
    expect(cad.status).toBe(201);
    const usuarioId = cad.body.usuario.id as string;
    const token = cad.body.accessToken as string;

    const perfil = await prisma.perfilFornecedor.create({
      data: {
        usuarioId,
        nomeComercial: `${nome} Eventos`,
        descricao: 'Serviço completo para testes',
        municipioId: municipioSpId,
        cidade: 'São Paulo',
        uf: 'SP',
        statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
      },
    });

    return { usuarioId, token, perfilId: perfil.id };
  }

  async function criarContratacaoPassada(
    organizadorId: string,
    perfilFornecedorId: string,
    nomeEvento: string,
  ) {
    const dataPassada = new Date(Date.now() - 10 * 24 * 3600 * 1000);
    const evento = await prisma.evento.create({
      data: {
        organizadorId,
        nome: nomeEvento,
        data: dataPassada,
        municipioId: municipioSpId,
        cidade: 'São Paulo',
        uf: 'SP',
        status: StatusEvento.ATIVO,
      },
    });
    const solicitacao = await prisma.solicitacao.create({
      data: {
        eventoId: evento.id,
        perfilFornecedorId,
        mensagem: 'Orçamento de teste',
        status: StatusSolicitacao.CONTRATADA,
      },
    });
    const proposta = await prisma.proposta.create({
      data: {
        solicitacaoId: solicitacao.id,
        valor: 2000,
        percentualSinal: 40,
        valorSinal: 800,
        saldoRestante: 1200,
        descricao: 'Proposta completa',
        validaAte: dataPassada,
        status: StatusProposta.ACEITA,
      },
    });
    const contratacao = await prisma.contratacao.create({
      data: {
        eventoId: evento.id,
        perfilFornecedorId,
        propostaId: proposta.id,
        valor: 2000,
        status: StatusContratacao.ATIVA,
      },
    });
    return { evento, solicitacao, contratacao };
  }

  async function criarPedidoAgoraConcluido(organizadorId: string, perfilFornecedorId: string) {
    return prisma.pedidoAgora.create({
      data: {
        clienteId: organizadorId,
        perfilFornecedorId,
        modo: ModoPedidoAgora.ENTREGA,
        status: StatusPedidoAgora.CONCLUIDO,
        municipioId: municipioSpId,
        subtotal: new Prisma.Decimal(120),
        taxaEntrega: new Prisma.Decimal(10),
        total: new Prisma.Decimal(130),
      },
    });
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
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
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    const mun = await prisma.municipio.findFirst({ where: { uf: 'SP' } });
    municipioSpId = mun!.codigoIbge;

    const cadCliente = await cadastrarUsuario(app, {
      nome: 'Cliente Principal',
      email: 'cliente.rep@teste.com',
      perfil: 'ORGANIZADOR',
    });
    tokenCliente = cadCliente.body.accessToken;
    clienteId = cadCliente.body.usuario.id;

    const cadOutro = await cadastrarUsuario(app, {
      nome: 'Outro Organizador',
      email: 'outro.rep@teste.com',
      perfil: 'ORGANIZADOR',
    });
    tokenOutroCliente = cadOutro.body.accessToken;

    const f1 = await criarFornecedorAprovado('forn.sol@teste.com', 'Fornecedor Solicitacao');
    tokenFornVinculadoSol = f1.token;
    fornVinculadoSolPerfilId = f1.perfilId;
    fornVinculadoSolUsuarioId = f1.usuarioId;

    const f2 = await criarFornecedorAprovado('forn.agora@teste.com', 'Fornecedor Agora');
    tokenFornVinculadoAgora = f2.token;
    fornVinculadoAgoraPerfilId = f2.perfilId;
    fornVinculadoAgoraUsuarioId = f2.usuarioId;

    const f3 = await criarFornecedorAprovado('forn.sem@teste.com', 'Fornecedor Sem Vinculo');
    tokenFornSemVinculo = f3.token;
    fornSemVinculoPerfilId = f3.perfilId;

    const senhaHash = await gerarHashSenha('AdminSenha123!');
    await prisma.usuario.create({
      data: {
        nome: 'Admin Rep',
        email: 'admin.rep@teste.com',
        senhaHash,
        perfil: PerfilUsuario.ADMIN,
      },
    });
    const loginAdmin = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'admin.rep@teste.com', senha: 'AdminSenha123!' });
    tokenAdmin = loginAdmin.body.accessToken;
  });

  it('recusa consulta sem autenticação em GET /usuarios/:id/reputacao (401)', async () => {
    const res = await request(app.getHttpServer()).get(`/usuarios/${clienteId}/reputacao`);
    expect(res.status).toBe(401);
  });

  it('retorna Novo no Combina com media null quando cliente tem menos de 3 avaliações reveladas e ignora ocultas', async () => {
    const { contratacao: c1 } = await criarContratacaoPassada(
      clienteId,
      fornVinculadoSolPerfilId,
      'Evento 1',
    );
    const { contratacao: c2 } = await criarContratacaoPassada(
      clienteId,
      fornVinculadoSolPerfilId,
      'Evento 2',
    );

    // 1 revelada + 1 oculta (double-blind) + 1 moderada (ocultadaEm) -> só 1 conta!
    await prisma.avaliacao.create({
      data: {
        contratacaoId: c1.id,
        autor: PapelAvaliacao.FORNECEDOR,
        nota: 5,
        etiquetas: ['EDUCADO'],
        comentario: 'Comentário privado que não deve vazar',
        revelada: true,
      },
    });
    await prisma.avaliacao.create({
      data: {
        contratacaoId: c2.id,
        autor: PapelAvaliacao.FORNECEDOR,
        nota: 1,
        etiquetas: ['PAGOU_CERTINHO'],
        revelada: false,
      },
    });

    const pedidoOculto = await criarPedidoAgoraConcluido(clienteId, fornVinculadoAgoraPerfilId);
    await prisma.avaliacaoAgora.create({
      data: {
        pedidoId: pedidoOculto.id,
        autorId: fornVinculadoAgoraUsuarioId,
        autorPapel: PerfilUsuario.FORNECEDOR,
        nota: 2,
        etiquetas: [EtiquetaAvaliacaoAgora.ENDERECO_CERTO],
        revelada: false,
      },
    });

    const res = await request(app.getHttpServer())
      .get(`/usuarios/${clienteId}/reputacao`)
      .set('Authorization', `Bearer ${tokenCliente}`);

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.novoNoCombina).toBe(true);
    expect(res.body.media).toBeNull();
    expect(res.body.membroDesde).toBeTruthy();
    expect(JSON.stringify(res.body)).not.toContain('Comentário privado');
  });

  it('bloqueia IDOR com 404 uniforme: fornecedor sem vínculo e outro organizador recebem 404; vinculados e admin recebem 200', async () => {
    // 2 contratações reveladas com fornVinculadoSol + 1 pedido Agora revelado com fornVinculadoAgora
    const { contratacao: c1 } = await criarContratacaoPassada(
      clienteId,
      fornVinculadoSolPerfilId,
      'Aniversário 1',
    );
    const { contratacao: c2 } = await criarContratacaoPassada(
      clienteId,
      fornVinculadoSolPerfilId,
      'Aniversário 2',
    );
    const pedidoAgora = await criarPedidoAgoraConcluido(clienteId, fornVinculadoAgoraPerfilId);

    await prisma.avaliacao.createMany({
      data: [
        {
          contratacaoId: c1.id,
          autor: PapelAvaliacao.FORNECEDOR,
          nota: 5,
          etiquetas: ['EDUCADO', 'PAGOU_CERTINHO', 'COMUNICACAO_CLARA'],
          comentario: 'Comentário sensível do fornecedor 1',
          revelada: true,
        },
        {
          contratacaoId: c2.id,
          autor: PapelAvaliacao.FORNECEDOR,
          nota: 4,
          etiquetas: ['EDUCADO', 'LOCAL_ORGANIZADO'],
          revelada: true,
        },
      ],
    });
    await prisma.avaliacaoAgora.create({
      data: {
        pedidoId: pedidoAgora.id,
        autorId: fornVinculadoAgoraUsuarioId,
        autorPapel: PerfilUsuario.FORNECEDOR,
        nota: 5,
        etiquetas: [EtiquetaAvaliacaoAgora.EDUCADO, EtiquetaAvaliacaoAgora.PAGOU_CERTINHO],
        comentario: 'Comentário sensível do Agora',
        revelada: true,
      },
    });

    // 1. Fornecedor SEM vínculo -> 404 NotFound (IDOR bloqueado sem vazar existência/perfil do alvo)
    const semVinculo = await request(app.getHttpServer())
      .get(`/usuarios/${clienteId}/reputacao`)
      .set('Authorization', `Bearer ${tokenFornSemVinculo}`);
    expect(semVinculo.status).toBe(404);

    // 2. Outro organizador -> 404 NotFound (mesma resposta de UUID inexistente)
    const outroOrg = await request(app.getHttpServer())
      .get(`/usuarios/${clienteId}/reputacao`)
      .set('Authorization', `Bearer ${tokenOutroCliente}`);
    expect(outroOrg.status).toBe(404);

    const inexistente = await request(app.getHttpServer())
      .get('/usuarios/00000000-0000-4000-8000-000000000000/reputacao')
      .set('Authorization', `Bearer ${tokenOutroCliente}`);
    expect(inexistente.status).toBe(404);
    expect(outroOrg.body.message).toBe(inexistente.body.message);
    expect(semVinculo.body.message).toBe(inexistente.body.message);

    // 3. Fornecedor com solicitação/contratação -> 200 (só campos mínimos, sem comentários nem distribuição)
    const comSol = await request(app.getHttpServer())
      .get(`/usuarios/${clienteId}/reputacao`)
      .set('Authorization', `Bearer ${tokenFornVinculadoSol}`);
    expect(comSol.status).toBe(200);
    expect(comSol.body.total).toBe(3);
    expect(comSol.body.novoNoCombina).toBe(false);
    expect(comSol.body.media).toBe(4.7); // (5+4+5)/3 = 4.666 -> 4.7
    expect(comSol.body.etiquetasTop).toHaveLength(3);
    expect(comSol.body.etiquetasTop[0].codigo).toBe('EDUCADO');
    expect(comSol.body.etiquetasTop[0].total).toBe(3);
    expect(comSol.body.membroDesde).toBeTruthy();
    expect(comSol.body.distribuicao).toBeUndefined();
    expect(JSON.stringify(comSol.body)).not.toContain('Comentário sensível');

    // 4. Fornecedor com pedido do Agora -> 200
    const comAgora = await request(app.getHttpServer())
      .get(`/usuarios/${clienteId}/reputacao`)
      .set('Authorization', `Bearer ${tokenFornVinculadoAgora}`);
    expect(comAgora.status).toBe(200);
    expect(comAgora.body.media).toBe(4.7);

    // 5. Admin -> 200 (vê de todos, inclusive detalhes)
    const adminRes = await request(app.getHttpServer())
      .get(`/usuarios/${clienteId}/reputacao`)
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.media).toBe(4.7);
    expect(adminRes.body.distribuicao).toEqual({
      estrela5: 2,
      estrela4: 1,
      estrela3: 0,
      estrela2: 0,
      estrela1: 0,
    });
  });

  it('reputação pública do fornecedor soma contratações + Agora sem precisar autenticar', async () => {
    const { contratacao: c1 } = await criarContratacaoPassada(
      clienteId,
      fornSemVinculoPerfilId,
      'Evento Fornecedor 1',
    );
    const { contratacao: c2 } = await criarContratacaoPassada(
      clienteId,
      fornSemVinculoPerfilId,
      'Evento Fornecedor 2',
    );
    const pedidoAgora = await criarPedidoAgoraConcluido(clienteId, fornSemVinculoPerfilId);

    await prisma.avaliacao.createMany({
      data: [
        {
          contratacaoId: c1.id,
          autor: PapelAvaliacao.ORGANIZADOR,
          nota: 5,
          etiquetas: ['PONTUAL', 'ATENDIMENTO_TOP'],
          revelada: true,
        },
        {
          contratacaoId: c2.id,
          autor: PapelAvaliacao.ORGANIZADOR,
          nota: 4,
          etiquetas: ['PONTUAL', 'CAPRICHADO'],
          revelada: true,
        },
      ],
    });
    await prisma.avaliacaoAgora.create({
      data: {
        pedidoId: pedidoAgora.id,
        autorId: clienteId,
        autorPapel: PerfilUsuario.ORGANIZADOR,
        nota: 5,
        etiquetas: [EtiquetaAvaliacaoAgora.PONTUAL, EtiquetaAvaliacaoAgora.QUENTINHA],
        revelada: true,
      },
    });

    const pub = await request(app.getHttpServer()).get(
      `/fornecedores/${fornSemVinculoPerfilId}/reputacao`,
    );
    expect(pub.status).toBe(200);
    expect(pub.body.total).toBe(3);
    expect(pub.body.novoNoCombina).toBe(false);
    expect(pub.body.media).toBe(4.7);
    expect(pub.body.etiquetasTop[0]).toEqual({ codigo: 'PONTUAL', rotulo: 'Pontual', total: 3 });
    expect(pub.body.membroDesde).toBeTruthy();

    // Usuário qualquer também pode consultar fornecedor aprovado via /usuarios/:id/reputacao
    const viaUsuario = await request(app.getHttpServer())
      .get(`/usuarios/${fornVinculadoSolUsuarioId}/reputacao`)
      .set('Authorization', `Bearer ${tokenOutroCliente}`);
    expect(viaUsuario.status).toBe(200);
    expect(viaUsuario.body.novoNoCombina).toBe(true);
  });

  it('permite avaliar contratação com etiquetas de 1 toque e respeita double-blind', async () => {
    const { contratacao } = await criarContratacaoPassada(
      clienteId,
      fornVinculadoSolPerfilId,
      'Evento Etiquetas',
    );

    const avOrg = await request(app.getHttpServer())
      .post(`/contratacoes/${contratacao.id}/avaliacoes`)
      .set('Authorization', `Bearer ${tokenCliente}`)
      .send({
        qualidade: 5,
        pontualidade: 5,
        comunicacao: 5,
        cumpriuProposta: 5,
        custoBeneficio: 5,
        etiquetas: ['PONTUAL', 'ATENDIMENTO_TOP'],
      });
    expect(avOrg.status).toBe(201);
    expect(avOrg.body.revelada).toBe(false);
    expect(avOrg.body.etiquetas).toEqual(['PONTUAL', 'ATENDIMENTO_TOP']);

    // Ainda não revelada: total do fornecedor segue 0
    const antes = await request(app.getHttpServer()).get(
      `/fornecedores/${fornVinculadoSolPerfilId}/reputacao`,
    );
    expect(antes.body.total).toBe(0);

    // Fornecedor avalia de volta -> ambas revelam simultaneamente
    const avForn = await request(app.getHttpServer())
      .post(`/contratacoes/${contratacao.id}/avaliacoes`)
      .set('Authorization', `Bearer ${tokenFornVinculadoSol}`)
      .send({
        qualidade: 5,
        pontualidade: 5,
        comunicacao: 5,
        cumpriuProposta: 5,
        custoBeneficio: 5,
        etiquetas: ['EDUCADO', 'PAGOU_CERTINHO'],
      });
    expect(avForn.status).toBe(201);
    expect(avForn.body.revelada).toBe(true);
    expect(avForn.body.etiquetas).toEqual(['EDUCADO', 'PAGOU_CERTINHO']);

    const depois = await request(app.getHttpServer()).get(
      `/fornecedores/${fornVinculadoSolPerfilId}/reputacao`,
    );
    expect(depois.body.total).toBe(1);
    expect(depois.body.etiquetasTop.map((e: { codigo: string }) => e.codigo)).toContain('PONTUAL');
  });

  it('nunca vaza avaliação ocultada pela moderação em GET /contratacoes/:id nem em GET /contratacoes/:id/avaliacoes', async () => {
    const { contratacao } = await criarContratacaoPassada(
      clienteId,
      fornVinculadoSolPerfilId,
      'Evento Moderado',
    );

    await prisma.avaliacao.create({
      data: {
        contratacaoId: contratacao.id,
        autor: PapelAvaliacao.ORGANIZADOR,
        nota: 1,
        etiquetas: ['PONTUAL'],
        comentario: 'Texto abusivo ocultado pela moderação',
        revelada: true,
        ocultadaEm: new Date(),
      },
    });

    const detalhe = await request(app.getHttpServer())
      .get(`/contratacoes/${contratacao.id}`)
      .set('Authorization', `Bearer ${tokenFornVinculadoSol}`);
    expect(detalhe.status).toBe(200);
    expect(detalhe.body.avaliacoes).toEqual([]);
    expect(JSON.stringify(detalhe.body)).not.toContain('Texto abusivo ocultado');

    const listaAv = await request(app.getHttpServer())
      .get(`/contratacoes/${contratacao.id}/avaliacoes`)
      .set('Authorization', `Bearer ${tokenFornVinculadoSol}`);
    expect(listaAv.status).toBe(200);
    expect(listaAv.body).toEqual([]);
    expect(JSON.stringify(listaAv.body)).not.toContain('Texto abusivo ocultado');
  });
});
