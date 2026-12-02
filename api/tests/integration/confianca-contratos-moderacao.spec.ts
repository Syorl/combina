import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import {
  AlvoDenuncia,
  MotivoDenuncia,
  PapelAvaliacao,
  PrismaClient,
  StatusAprovacaoFornecedor,
  StatusContratacao,
  StatusDenuncia,
  StatusEvento,
  StatusProposta,
  StatusSolicitacao,
  StatusVerificacao,
} from '../../src/generated/prisma/client';
import { gerarHashSenha } from '../../src/shared/utils/senha';
import { cadastrarUsuario } from './helpers';
import { limparTabelas, obterPrismaClient } from './setup';

describe('Confiança, Contratos e Moderação (Fase 7 - Integração HTTP)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaClient;

  let tokenOrg: string;
  let usuarioOrgId: string;

  let tokenOrgTerceiro: string;
  let usuarioOrgTerceiroId: string;

  let tokenForn: string;
  let usuarioFornId: string;
  let perfilFornecedorId: string;

  let tokenAdmin: string;
  let usuarioAdminId: string;

  let eventoId: string;
  let solicitacaoId: string;
  let propostaId: string;
  let contratacaoId: string;

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    prisma = obterPrismaClient();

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

    app = moduleFixture.createNestApplication<NestExpressApplication>();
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
    if (app) {
      await app.close();
    }
  });

  beforeEach(async () => {
    await limparTabelas();

    const sufixo = Math.random().toString(36).substring(2, 8);

    // 1. Cadastra Organizador Principal
    const resOrg = await cadastrarUsuario(app, {
      nome: 'Juliana Organizadora',
      email: `juliana_${sufixo}@teste.com`,
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
    });
    tokenOrg = resOrg.body.accessToken;
    usuarioOrgId = resOrg.body.usuario.id;

    // 2. Cadastra Organizador Terceiro (para testes de IDOR)
    const resTerceiro = await cadastrarUsuario(app, {
      nome: 'Terceiro Intruso',
      email: `terceiro_${sufixo}@teste.com`,
      senha: 'SenhaSegura123!',
      perfil: 'ORGANIZADOR',
    });
    tokenOrgTerceiro = resTerceiro.body.accessToken;
    usuarioOrgTerceiroId = resTerceiro.body.usuario.id;

    // 3. Cadastra Fornecedor
    const resForn = await cadastrarUsuario(app, {
      nome: 'Gastronomia Nobre',
      email: `forn_${sufixo}@teste.com`,
      senha: 'SenhaSegura123!',
      perfil: 'FORNECEDOR',
    });
    tokenForn = resForn.body.accessToken;
    usuarioFornId = resForn.body.usuario.id;

    // 4. Cria Admin
    const emailAdmin = `admin_${sufixo}@teste.com`;
    const senhaHashAdmin = await gerarHashSenha('SenhaAdminForte123!');
    const adminUser = await prisma.usuario.create({
      data: {
        nome: 'Admin Chefe',
        email: emailAdmin,
        senhaHash: senhaHashAdmin,
        perfil: 'ADMIN',
      },
    });
    usuarioAdminId = adminUser.id;
    const resLoginAdmin = await http().post('/auth/login').send({
      email: emailAdmin,
      senha: 'SenhaAdminForte123!',
    });
    tokenAdmin = resLoginAdmin.body.accessToken;

    // 5. Configura e aprova perfil do fornecedor
    const resPerfil = await http()
      .put('/fornecedores/meu-perfil')
      .set(auth(tokenForn))
      .send({
        nomeComercial: 'Gastronomia Nobre Ltda',
        descricao: 'Buffet premium para celebrações especiais',
        municipioId: 3550308, // São Paulo
      });
    perfilFornecedorId = resPerfil.body.id;

    await prisma.perfilFornecedor.update({
      where: { id: perfilFornecedorId },
      data: { statusAprovacao: StatusAprovacaoFornecedor.APROVADO },
    });

    // 6. Cria evento ativo com data futura
    const dataFutura = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000);
    const resEvento = await http()
      .post('/eventos')
      .set(auth(tokenOrg))
      .send({
        nome: 'Bodas de Ouro',
        data: dataFutura.toISOString(),
        municipioId: 3550308,
      });
    eventoId = resEvento.body.id;

    // 7. Envia solicitação e proposta
    const resSolicitacao = await http()
      .post('/solicitacoes')
      .set(auth(tokenOrg))
      .send({
        eventoId,
        fornecedorId: perfilFornecedorId,
        mensagem: 'Gostaria de um orçamento de buffet completo',
      });
    solicitacaoId = resSolicitacao.body.id;

    const validaAte = new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString();
    const resProposta = await http()
      .post(`/solicitacoes/${solicitacaoId}/propostas`)
      .set(auth(tokenForn))
      .send({
        valor: 6000,
        percentualSinal: 30,
        descricao: 'Buffet Completo com bebidas inclusas',
        validaAte,
      });
    propostaId = resProposta.body.id;
  });

  describe('1. Contratos Eletrônicos em PDF', () => {
    it('gera contrato imutável e hash estável ao aceitar proposta', async () => {
      // Aceita a proposta
      const resAceite = await http()
        .post(`/propostas/${propostaId}/aceitar`)
        .set(auth(tokenOrg))
        .send();

      expect(resAceite.status).toBe(200);
      contratacaoId = resAceite.body.id;
      expect(contratacaoId).toBeDefined();

      // Consulta o contrato gerado via API
      const resContrato = await http()
        .get(`/contratacoes/${contratacaoId}/contrato`)
        .set(auth(tokenOrg));

      expect(resContrato.status).toBe(200);
      expect(resContrato.body.numero).toMatch(/^CT-\d{6}-[A-Z0-9]{8}$/);
      expect(resContrato.body.hashSha256).toMatch(/^[a-f0-9]{64}$/);
      expect(resContrato.body.termos).toContain('Gastronomia Nobre Ltda');
      expect(resContrato.body.termos).toContain('Juliana Organizadora');
      expect(resContrato.body.termos).toContain('R$ 6000.00');
      expect(resContrato.body.termos).toContain('POLÍTICA DE CANCELAMENTO');
      expect(resContrato.body.aceiteOrganizadorEm).toBeNull();
      expect(resContrato.body.aceiteFornecedorEm).toBeNull();
      expect(resContrato.body.meuAceite).toBe(false);

      // Terceiro não pode visualizar o contrato (IDOR 404)
      const resIdor = await http()
        .get(`/contratacoes/${contratacaoId}/contrato`)
        .set(auth(tokenOrgTerceiro));
      expect(resIdor.status).toBe(404);
    });

    it('permite download do PDF gerado apenas para as partes (terceiro recebe 404)', async () => {
      // Aceita proposta para gerar contratação e contrato
      const resAceite = await http()
        .post(`/propostas/${propostaId}/aceitar`)
        .set(auth(tokenOrg))
        .send();
      contratacaoId = resAceite.body.id;

      // Organizador baixa PDF
      const resPdfOrg = await http()
        .get(`/contratacoes/${contratacaoId}/contrato.pdf`)
        .set(auth(tokenOrg));
      expect(resPdfOrg.status).toBe(200);
      expect(resPdfOrg.headers['content-type']).toContain('application/pdf');
      expect(resPdfOrg.headers['content-disposition']).toContain('.pdf');
      expect(resPdfOrg.body.slice(0, 4).toString()).toBe('%PDF');

      // Fornecedor baixa PDF
      const resPdfForn = await http()
        .get(`/contratacoes/${contratacaoId}/contrato.pdf`)
        .set(auth(tokenForn));
      expect(resPdfForn.status).toBe(200);
      expect(resPdfForn.headers['content-type']).toContain('application/pdf');

      // Terceiro recebe 404 (IDOR)
      const resPdfTerceiro = await http()
        .get(`/contratacoes/${contratacaoId}/contrato.pdf`)
        .set(auth(tokenOrgTerceiro));
      expect(resPdfTerceiro.status).toBe(404);
    });

    it('realiza aceite eletrônico com IP anonimizado (ignorando X-Forwarded-For forjado sem trust proxy), rejeita duplicidade com 409 e garante imutabilidade', async () => {
      const resAceite = await http()
        .post(`/propostas/${propostaId}/aceitar`)
        .set(auth(tokenOrg))
        .send();
      contratacaoId = resAceite.body.id;

      // 1. Organizador aceita contrato: sem trust proxy, X-Forwarded-For cru é ignorado e req.ip local é anonimizado
      const resAceiteOrg = await http()
        .post(`/contratacoes/${contratacaoId}/contrato/aceitar`)
        .set(auth(tokenOrg))
        .set('X-Forwarded-For', '189.40.122.95')
        .set('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)');

      expect(resAceiteOrg.status).toBe(200);
      expect(resAceiteOrg.body.aceiteOrganizadorEm).not.toBeNull();
      expect(resAceiteOrg.body.aceiteOrganizadorIp).toBe('127.0.0.xxx');
      expect(resAceiteOrg.body.aceiteOrganizadorUserAgent).toContain('Mozilla/5.0');

      // 2. Repetição de aceite pelo mesmo organizador retorna 409 Conflict
      const resRepeticaoOrg = await http()
        .post(`/contratacoes/${contratacaoId}/contrato/aceitar`)
        .set(auth(tokenOrg))
        .send();
      expect(resRepeticaoOrg.status).toBe(409);

      // 3. Fornecedor aceita contrato (também ignora X-Forwarded-For cru sem trust proxy)
      const resAceiteForn = await http()
        .post(`/contratacoes/${contratacaoId}/contrato/aceitar`)
        .set(auth(tokenForn))
        .set('X-Forwarded-For', '201.86.50.12')
        .set('User-Agent', 'Safari/605.1.15');

      expect(resAceiteForn.status).toBe(200);
      expect(resAceiteForn.body.aceiteFornecedorEm).not.toBeNull();
      expect(resAceiteForn.body.aceiteFornecedorIp).toBe('127.0.0.xxx');

      // 4. Repetição de aceite pelo fornecedor retorna 409 Conflict
      const resRepeticaoForn = await http()
        .post(`/contratacoes/${contratacaoId}/contrato/aceitar`)
        .set(auth(tokenForn))
        .send();
      expect(resRepeticaoForn.status).toBe(409);

      // 5. Auditoria registrou CONTRATO_ACEITO
      const auditoria = await prisma.registroAuditoria.findMany({
        where: { acao: 'CONTRATO_ACEITO' as any, alvoId: resAceiteForn.body.id },
      });
      expect(auditoria.length).toBe(2);

      // 6. Terceiro tentando aceitar recebe 404
      const resTerceiroAceitar = await http()
        .post(`/contratacoes/${contratacaoId}/contrato/aceitar`)
        .set(auth(tokenOrgTerceiro))
        .send();
      expect(resTerceiroAceitar.status).toBe(404);
    });

    it('com trust proxy ativo, anonimiza o IP do salto confiável e ignora IP forjado no início de X-Forwarded-For', async () => {
      const resAceite = await http()
        .post(`/propostas/${propostaId}/aceitar`)
        .set(auth(tokenOrg))
        .send();
      contratacaoId = resAceite.body.id;

      app.set('trust proxy', 1);
      try {
        const resAceiteOrg = await http()
          .post(`/contratacoes/${contratacaoId}/contrato/aceitar`)
          .set(auth(tokenOrg))
          .set('X-Forwarded-For', '9.9.9.9, 189.40.122.95')
          .set('User-Agent', 'Mozilla/5.0');

        expect(resAceiteOrg.status).toBe(200);
        expect(resAceiteOrg.body.aceiteOrganizadorIp).toBe('189.40.122.xxx');

        const resAceiteForn = await http()
          .post(`/contratacoes/${contratacaoId}/contrato/aceitar`)
          .set(auth(tokenForn))
          .set('X-Forwarded-For', '201.86.50.12')
          .set('User-Agent', 'Safari/605.1.15');

        expect(resAceiteForn.status).toBe(200);
        expect(resAceiteForn.body.aceiteFornecedorIp).toBe('201.86.50.xxx');
      } finally {
        app.set('trust proxy', false);
      }
    });
  });

  describe('2. Verificação de Fornecedor (CNPJ e Selos)', () => {
    it('valida CNPJ e exigência de 3 fotos descritas: rejeita sem fotos ou com CNPJ inválido e aceita válido', async () => {
      // Rejeita CNPJ com dígitos incorretos
      const resInvalido = await http()
        .post('/fornecedores/me/verificacao')
        .set(auth(tokenForn))
        .send({
          cnpj: '00.000.000/0001-92', // dígito verificador errado
          razaoSocial: 'Gastronomia Nobre Ltda',
        });
      expect(resInvalido.status).toBe(400);
      expect(resInvalido.body.message).toContain('CNPJ inválido');

      // Rejeita CNPJ com sequência repetida
      const resRepetido = await http()
        .post('/fornecedores/me/verificacao')
        .set(auth(tokenForn))
        .send({
          cnpj: '11.111.111/1111-11',
          razaoSocial: 'Gastronomia Nobre Ltda',
        });
      expect(resRepetido.status).toBe(400);

      // Rejeita CNPJ válido caso não tenha 3 fotos com descrição acessível
      const resSemFotos = await http()
        .post('/fornecedores/me/verificacao')
        .set(auth(tokenForn))
        .send({
          cnpj: '00.000.000/0001-91', // Banco do Brasil
          razaoSocial: 'Gastronomia Nobre Ltda',
        });
      expect(resSemFotos.status).toBe(400);
      expect(resSemFotos.body.message).toContain('3 fotos');

      // Cadastra as 3 fotos com descrição
      for (let i = 1; i <= 3; i++) {
        await prisma.fotoPortfolio.create({
          data: {
            perfilFornecedorId,
            arquivo: `foto_${i}.jpg`,
            miniatura: `foto_${i}_thumb.jpg`,
            largura: 800,
            altura: 600,
            descricaoAlt: `Foto acessível ${i}`,
            ordem: i,
          },
        });
      }

      // Aceita CNPJ válido oficial tendo as 3 fotos descritas
      const resValido = await http()
        .post('/fornecedores/me/verificacao')
        .set(auth(tokenForn))
        .send({
          cnpj: '00.000.000/0001-91', // Banco do Brasil
          razaoSocial: 'Gastronomia Nobre Ltda',
        });
      expect(resValido.status).toBe(200);
      expect(resValido.body.status).toBe('PENDENTE');
    });

    it('somente admin pode verificar fornecedor (não-admin recebe 403) e gera auditoria', async () => {
      // Cadastra 3 fotos descritas para satisfazer requisito
      for (let i = 1; i <= 3; i++) {
        await prisma.fotoPortfolio.create({
          data: {
            perfilFornecedorId,
            arquivo: `foto_admin_${i}.jpg`,
            miniatura: `foto_admin_${i}_thumb.jpg`,
            largura: 800,
            altura: 600,
            descricaoAlt: `Foto acessível ${i}`,
            ordem: i,
          },
        });
      }

      // Submete verificação com CNPJ válido
      await http()
        .post('/fornecedores/me/verificacao')
        .set(auth(tokenForn))
        .send({
          cnpj: '33.000.167/0001-01',
          razaoSocial: 'Gastronomia Nobre Ltda',
        });

      // Organizador tenta verificar fornecedor -> 403 Forbidden
      const resNaoAdmin = await http()
        .post(`/admin/fornecedores/${perfilFornecedorId}/verificar`)
        .set(auth(tokenOrg))
        .send();
      expect(resNaoAdmin.status).toBe(403);

      // Admin verifica fornecedor -> 200 OK
      const resAdmin = await http()
        .post(`/admin/fornecedores/${perfilFornecedorId}/verificar`)
        .set(auth(tokenAdmin))
        .send();
      expect(resAdmin.status).toBe(200);
      expect(resAdmin.body.verificado).toBe(true);

      // Auditoria registrada
      const auditoria = await prisma.registroAuditoria.findFirst({
        where: {
          acao: 'ADMIN_FORNECEDOR_VERIFICADO' as any,
          alvoId: perfilFornecedorId,
        },
      });
      expect(auditoria).not.toBeNull();
      expect(auditoria?.atorId).toBe(usuarioAdminId);

      // Selo verificado exposto na loja pública
      const resLoja = await http()
        .get(`/fornecedores/${perfilFornecedorId}`)
        .set(auth(tokenOrg));
      expect(resLoja.status).toBe(200);
      expect(resLoja.body.verificado).toBe(true);

      // Selo verificado exposto na busca do marketplace
      const resMarketplace = await http()
        .get('/fornecedores')
        .set(auth(tokenOrg));
      expect(resMarketplace.status).toBe(200);
      const fornEncontrado = resMarketplace.body.dados.find(
        (f: any) => f.id === perfilFornecedorId,
      );
      expect(fornEncontrado).toBeDefined();
      expect(fornEncontrado.verificado).toBe(true);
    });

    it('calcula selo respondeRapido (mediana < 2h nos últimos 30 dias)', async () => {
      // Simula solicitação respondida em 30 minutos (0.5 h) há 2 dias
      const agora = Date.now();
      const solicitacaoAntiga = await prisma.solicitacao.create({
        data: {
          eventoId,
          perfilFornecedorId,
          mensagem: 'Solicitação recente',
          status: StatusSolicitacao.RESPONDIDA,
          criadoEm: new Date(agora - 2 * 24 * 60 * 60 * 1000),
        },
      });

      // Cria proposta respondida 30 min depois
      await prisma.proposta.create({
        data: {
          solicitacaoId: solicitacaoAntiga.id,
          valor: 2000,
          percentualSinal: 20,
          valorSinal: 400,
          saldoRestante: 1600,
          descricao: 'Resposta rápida',
          validaAte: new Date(agora + 10 * 24 * 60 * 60 * 1000),
          status: StatusProposta.ENVIADA,
          criadoEm: new Date(solicitacaoAntiga.criadoEm.getTime() + 30 * 60 * 1000),
        },
      });

      // Consulta no marketplace e perfil público
      const resLoja = await http()
        .get(`/fornecedores/${perfilFornecedorId}`)
        .set(auth(tokenOrg));
      expect(resLoja.status).toBe(200);
      expect(resLoja.body.respondeRapido).toBe(true);

      const resMarketplace = await http()
        .get('/fornecedores')
        .set(auth(tokenOrg));
      const forn = resMarketplace.body.dados.find((f: any) => f.id === perfilFornecedorId);
      expect(forn.respondeRapido).toBe(true);
    });
  });

  describe('3. Moderação no Admin (OCULTAR, MANTER, ADVERTIR)', () => {
    let denunciaMensagemId: string;
    let denunciaAvaliacaoId: string;
    let mensagemId: string;
    let avaliacaoId: string;

    beforeEach(async () => {
      // Cria mensagem enviada pelo fornecedor
      const msg = await prisma.mensagem.create({
        data: {
          solicitacaoId,
          autorId: usuarioFornId,
          texto: 'Texto com propaganda excessiva ou conteúdo questionável',
        },
      });
      mensagemId = msg.id;

      // Cria contratação e avaliação realizada pelo organizador
      const contratacao = await prisma.contratacao.create({
        data: {
          propostaId,
          eventoId,
          perfilFornecedorId,
          valor: 3000,
          percentualSinal: 20,
          valorSinal: 600,
          saldoRestante: 2400,
          status: StatusContratacao.FINALIZADA,
        },
      });

      const avaliacao = await prisma.avaliacao.create({
        data: {
          contratacaoId: contratacao.id,
          autor: PapelAvaliacao.ORGANIZADOR,
          nota: 1.0,
          comentario: 'Avaliação suspeita',
        },
      });
      avaliacaoId = avaliacao.id;

      // Denuncia a mensagem
      const resDenMsg = await http()
        .post('/denuncias')
        .set(auth(tokenOrg))
        .send({
          alvo: 'MENSAGEM',
          alvoId: mensagemId,
          motivo: 'SPAM',
          descricao: 'Spam comercial não solicitado',
        });
      denunciaMensagemId = resDenMsg.body.id;

      // Denuncia a avaliação
      const resDenAval = await http()
        .post('/denuncias')
        .set(auth(tokenForn))
        .send({
          alvo: 'AVALIACAO',
          alvoId: avaliacaoId,
          motivo: 'CONTEUDO_OFENSIVO',
          descricao: 'Ofensa e difamação infundada',
        });
      denunciaAvaliacaoId = resDenAval.body.id;
    });

    it('ação OCULTAR: oculta mensagem e fecha denúncia como PROCEDENTE com auditoria', async () => {
      const resDecisao = await http()
        .post(`/admin/denuncias/${denunciaMensagemId}/decidir`)
        .set(auth(tokenAdmin))
        .send({
          acao: 'OCULTAR',
          decisao: 'Conteúdo considerado impróprio para a plataforma',
        });

      expect(resDecisao.status).toBe(200);
      expect(resDecisao.body.status).toBe(StatusDenuncia.PROCEDENTE);

      // Mensagem foi ocultada
      const msgAtualizada = await prisma.mensagem.findUnique({
        where: { id: mensagemId },
      });
      expect(msgAtualizada?.ocultadaEm).not.toBeNull();

      // Auditoria registrada
      const audit = await prisma.registroAuditoria.findFirst({
        where: {
          acao: 'ADMIN_DENUNCIA_DECIDIDA' as any,
          alvoId: denunciaMensagemId,
        },
      });
      expect(audit).not.toBeNull();
      expect(audit?.detalhes).toMatchObject({ acaoModeracao: 'OCULTAR' });
    });

    it('ação MANTER: mantém avaliação visível e arquiva denúncia com auditoria', async () => {
      const resDecisao = await http()
        .post(`/admin/denuncias/${denunciaAvaliacaoId}/decidir`)
        .set(auth(tokenAdmin))
        .send({
          acao: 'MANTER',
          decisao: 'Avaliação expressa opinião legítima do cliente',
        });

      expect(resDecisao.status).toBe(200);
      expect(resDecisao.body.status).toBe(StatusDenuncia.ARQUIVADA);

      // Avaliação não foi ocultada
      const avalAtualizada = await prisma.avaliacao.findUnique({
        where: { id: avaliacaoId },
      });
      expect(avalAtualizada?.ocultadaEm).toBeNull();

      // Auditoria registrada
      const audit = await prisma.registroAuditoria.findFirst({
        where: {
          acao: 'ADMIN_DENUNCIA_DECIDIDA' as any,
          alvoId: denunciaAvaliacaoId,
        },
      });
      expect(audit).not.toBeNull();
      expect(audit?.detalhes).toMatchObject({ acaoModeracao: 'MANTER' });
    });

    it('ação ADVERTIR: envia notificação de advertência ao autor, fecha denúncia como PROCEDENTE e audita', async () => {
      const resDecisao = await http()
        .post(`/admin/denuncias/${denunciaMensagemId}/decidir`)
        .set(auth(tokenAdmin))
        .send({
          acao: 'ADVERTIR',
          decisao: 'Mensagem viola as boas práticas da comunidade',
        });

      expect(resDecisao.status).toBe(200);
      expect(resDecisao.body.status).toBe(StatusDenuncia.PROCEDENTE);

      // Notificação enviada ao autor da mensagem (usuarioFornId)
      const notificacao = await prisma.notificacao.findFirst({
        where: {
          usuarioId: usuarioFornId,
          tipo: 'MODERACAO_ADVERTENCIA' as any,
        },
      });
      expect(notificacao).not.toBeNull();
      expect(notificacao?.mensagem).toContain('Mensagem viola as boas práticas');

      // Auditoria registrada
      const audit = await prisma.registroAuditoria.findFirst({
        where: {
          acao: 'ADMIN_DENUNCIA_DECIDIDA' as any,
          alvoId: denunciaMensagemId,
        },
      });
      expect(audit).not.toBeNull();
      expect(audit?.detalhes).toMatchObject({ acaoModeracao: 'ADVERTIR' });
    });
  });
});
