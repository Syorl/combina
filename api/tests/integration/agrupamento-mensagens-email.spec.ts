import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { MailService } from '../../src/shared/mail/mail.service';
import { TipoNotificacao } from '../../src/generated/prisma/client';
import { INTERVALO_AGRUPAMENTO_MS } from '../../src/modules/emails/service/agrupador-mensagens-email.service';

describe('Agrupamento de E-mails de Novas Mensagens (Integração)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let mailService: MailService;

  let tokenOrg: string;
  let tokenForn: string;
  let usuarioOrgId: string;
  let usuarioFornId: string;
  let solicitacaoId: string;
  let perfilFornId: string;

  beforeAll(async () => {
    jest.spyOn(ThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true);
    const modulo = await Test.createTestingModule({ imports: [AppModule] })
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

    app = modulo.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
    );
    await app.init();

    prisma = app.get(PrismaService);
    mailService = app.get(MailService);
  });

  afterAll(async () => {
    await app?.close();
  });

  const cadastrar = async (nome: string, email: string, perfil: 'ORGANIZADOR' | 'FORNECEDOR') => {
    const r = await request(app.getHttpServer())
      .post('/auth/cadastro')
      .send({
        nome,
        email,
        senha: 'SenhaSegura123!',
        perfil,
        aceiteTermosVersao: '1.0',
      })
      .expect(201);
    return { token: r.body.accessToken as string, id: r.body.usuario.id as string };
  };

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  beforeEach(async () => {
    mailService.limparEmailsSimulados();

    const org = await cadastrar('Mariana Silva', 'mariana.org@teste.com', 'ORGANIZADOR');
    const forn = await cadastrar('Buffet Festas', 'buffet@teste.com', 'FORNECEDOR');
    tokenOrg = org.token;
    tokenForn = forn.token;
    usuarioOrgId = org.id;
    usuarioFornId = forn.id;

    const perfil = await request(app.getHttpServer())
      .put('/fornecedores/meu-perfil')
      .set(auth(tokenForn))
      .send({ nomeComercial: 'Buffet Delícias & Sabores', descricao: 'Buffet de alta gastronomia', municipioId: 3509502 });
    perfilFornId = perfil.body.id;
    await prisma.perfilFornecedor.update({ where: { id: perfilFornId }, data: { statusAprovacao: 'APROVADO' } });

    const evento = await request(app.getHttpServer())
      .post('/eventos')
      .set(auth(tokenOrg))
      .send({ nome: 'Casamento Mariana & Lucas', data: new Date(Date.now() + 40 * 86_400_000).toISOString(), municipioId: 3509502 });

    const sol = await request(app.getHttpServer())
      .post('/solicitacoes')
      .set(auth(tokenOrg))
      .send({ eventoId: evento.body.id, fornecedorId: perfilFornId, mensagem: 'Gostaria de um orçamento detalhado' });
    solicitacaoId = sol.body.id;
  });

  it('não envia e-mail se o destinatário não tem preferência de e-mail para mensagens', async () => {
    // Por padrão, MENSAGEM_RECEBIDA tem preferência de e-mail desligada
    await request(app.getHttpServer())
      .post(`/solicitacoes/${solicitacaoId}/mensagens`)
      .set(auth(tokenOrg))
      .send({ texto: 'Olá, qual o cardápio disponível?' })
      .expect(201);

    const emails = mailService.obterEmailsSimulados();
    const emailsMensagem = emails.filter((e) => e.assunto.includes('mensagem'));
    expect(emailsMensagem.length).toBe(0);
  });

  it('com preferência de e-mail ativa: envia o 1º e-mail e agrupa mensagens seguintes nos 15 min', async () => {
    // 1. Ativa a preferência de e-mail para MENSAGEM_RECEBIDA para o fornecedor
    await prisma.preferenciaNotificacao.upsert({
      where: {
        usuarioId_tipo: {
          usuarioId: usuarioFornId,
          tipo: TipoNotificacao.MENSAGEM_RECEBIDA,
        },
      },
      update: { email: true },
      create: {
        usuarioId: usuarioFornId,
        tipo: TipoNotificacao.MENSAGEM_RECEBIDA,
        email: true,
        plataforma: true,
        push: true,
      },
    });

    // 2. Organizador envia a 1ª mensagem
    await request(app.getHttpServer())
      .post(`/solicitacoes/${solicitacaoId}/mensagens`)
      .set(auth(tokenOrg))
      .send({ texto: 'Mensagem número um' })
      .expect(201);

    let emails = mailService.obterEmailsSimulados();
    let emailsMensagem = emails.filter((e) => e.para === 'buffet@teste.com');
    expect(emailsMensagem.length).toBe(1);
    expect(emailsMensagem[0].assunto).toContain('Nova mensagem');
    expect(emailsMensagem[0].texto).toContain('Mensagem número um');
    expect(emailsMensagem[0].html).toContain('Mensagem número um');
    expect(emailsMensagem[0].html).toContain('#d9381e');
    expect(emailsMensagem[0].html).toContain('/fornecedor/solicitacoes/');

    // Verifica que gravou registro em emails_resumo_conversa
    const controle = await prisma.emailResumoConversa.findUnique({
      where: {
        solicitacaoId_usuarioId: {
          solicitacaoId,
          usuarioId: usuarioFornId,
        },
      },
    });
    expect(controle).not.toBeNull();
    expect(controle?.ultimoEnvioEm).toBeDefined();

    // 3. Organizador envia a 2ª mensagem imediatamente (dentro dos 15 minutos)
    await request(app.getHttpServer())
      .post(`/solicitacoes/${solicitacaoId}/mensagens`)
      .set(auth(tokenOrg))
      .send({ texto: 'Mensagem número dois logo em seguida' })
      .expect(201);

    // 4. Organizador envia a 3ª mensagem também dentro dos 15 minutos
    await request(app.getHttpServer())
      .post(`/solicitacoes/${solicitacaoId}/mensagens`)
      .set(auth(tokenOrg))
      .send({ texto: 'Mensagem número três ainda na mesma janela' })
      .expect(201);

    // O número de e-mails enviados NÃO deve aumentar (mantém exatamente 1)
    emails = mailService.obterEmailsSimulados();
    emailsMensagem = emails.filter((e) => e.para === 'buffet@teste.com');
    expect(emailsMensagem.length).toBe(1);

    // 5. Simula a passagem de mais de 15 minutos retroagindo o timestamp do último envio
    const dataPassada = new Date(Date.now() - (INTERVALO_AGRUPAMENTO_MS + 60_000));
    await prisma.emailResumoConversa.update({
      where: {
        solicitacaoId_usuarioId: {
          solicitacaoId,
          usuarioId: usuarioFornId,
        },
      },
      data: {
        ultimoEnvioEm: dataPassada,
      },
    });

    // 6. Organizador envia a 4ª mensagem após o intervalo de 15 minutos
    await request(app.getHttpServer())
      .post(`/solicitacoes/${solicitacaoId}/mensagens`)
      .set(auth(tokenOrg))
      .send({ texto: 'Mensagem número quatro após os 15 minutos' })
      .expect(201);

    // Agora o segundo e-mail DEVE ser disparado com o resumo agrupado das mensagens acumuladas
    emails = mailService.obterEmailsSimulados();
    emailsMensagem = emails.filter((e) => e.para === 'buffet@teste.com');
    expect(emailsMensagem.length).toBe(2);

    const segundoEmail = emailsMensagem[1];
    expect(segundoEmail.assunto).toContain('Resumo');
    expect(segundoEmail.texto).toContain('Mensagem número dois logo em seguida');
    expect(segundoEmail.texto).toContain('Mensagem número quatro após os 15 minutos');
    expect(segundoEmail.html).toContain('Mensagem número três ainda na mesma janela');
  });

  it('respeita conversa silenciada: nunca envia e-mail mesmo com preferência ativa e fora da janela de 15 min', async () => {
    // 1. Ativa a preferência de e-mail do fornecedor
    await prisma.preferenciaNotificacao.upsert({
      where: {
        usuarioId_tipo: {
          usuarioId: usuarioFornId,
          tipo: TipoNotificacao.MENSAGEM_RECEBIDA,
        },
      },
      update: { email: true },
      create: {
        usuarioId: usuarioFornId,
        tipo: TipoNotificacao.MENSAGEM_RECEBIDA,
        email: true,
        plataforma: true,
        push: true,
      },
    });

    // 2. Silencia a conversa para o fornecedor
    await prisma.conversaSilenciada.create({
      data: {
        usuarioId: usuarioFornId,
        solicitacaoId,
      },
    });

    // 3. Organizador envia mensagem
    await request(app.getHttpServer())
      .post(`/solicitacoes/${solicitacaoId}/mensagens`)
      .set(auth(tokenOrg))
      .send({ texto: 'Tentativa de mensagem para conversa silenciada' })
      .expect(201);

    const emails = mailService.obterEmailsSimulados();
    const emailsMensagem = emails.filter((e) => e.para === 'buffet@teste.com');
    expect(emailsMensagem.length).toBe(0);
  });
});
