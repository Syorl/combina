import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { MailService } from '../../src/shared/mail/mail.service';
import { PrismaService } from '../../src/shared/prisma/prisma.service';
import { gerarHashSenha } from '../../src/shared/utils/senha';

const sendMail = jest.fn();
jest.mock('nodemailer', () => ({ createTransport: jest.fn(() => ({ sendMail })) }));

const SENHA = 'SenhaSegura123!';

async function criarApp(sobrescreverMail?: { enviar: jest.Mock } | MailService): Promise<INestApplication> {
  jest.spyOn(ThrottlerGuard.prototype, 'canActivate').mockResolvedValue(true);
  let construtor = Test.createTestingModule({ imports: [AppModule] })
    .overrideGuard(ThrottlerGuard)
    .useValue({ canActivate: () => true })
    .overrideProvider(ThrottlerStorage)
    .useValue({ increment: async () => ({ totalHits: 0, timeToExpire: 0, isBlocked: false, timeToBlockExpire: 0 }) });
  if (sobrescreverMail) construtor = construtor.overrideProvider(MailService).useValue(sobrescreverMail);
  const modulo = await construtor.compile();
  const app = modulo.createNestApplication();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.init();
  return app;
}

describe('Auditoria e reforços de autenticação (Integração HTTP)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const mail = { enviar: jest.fn().mockResolvedValue(undefined) };

  const http = () => request(app.getHttpServer());
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

  beforeAll(async () => {
    app = await criarApp(mail);
    prisma = app.get(PrismaService);
  });

  afterAll(async () => {
    await app?.close();
  });

  beforeEach(() => mail.enviar.mockClear());

  const cadastrar = async (nome: string, email: string, perfil: 'ORGANIZADOR' | 'FORNECEDOR') => {
    const r = await http().post('/auth/cadastro').send({ nome, email, senha: SENHA, perfil,
        aceiteTermosVersao: '1.0',
      }).expect(201);
    return { token: r.body.accessToken as string, id: r.body.usuario.id as string, email };
  };

  const criarAdmin = async () => {
    await prisma.usuario.create({ data: { nome: 'Admin Master', email: 'admin@teste.com', senhaHash: await gerarHashSenha(SENHA), perfil: 'ADMIN' } });
    const r = await http().post('/auth/login').send({ email: 'admin@teste.com', senha: SENHA }).expect(200);
    return { token: r.body.accessToken as string, id: r.body.usuario.id as string };
  };

  const registros = (acao: string) => prisma.registroAuditoria.findMany({ where: { acao: acao as never }, orderBy: { criadoEm: 'asc' } });

  describe('Registros', () => {
    it('login falho grava registro sem a senha e sem o e-mail em claro; login ok e cadastro também', async () => {
      const ana = await cadastrar('Ana', 'ana@teste.com', 'ORGANIZADOR');
      await http().post('/auth/login').send({ email: 'ana@teste.com', senha: 'senha-errada-secreta-999' }).expect(401);
      await http().post('/auth/login').send({ email: 'fantasma@teste.com', senha: 'outra-senha-secreta-777' }).expect(401);
      await http().post('/auth/login').send({ email: 'ana@teste.com', senha: SENHA }).expect(200);

      const falhas = await registros('LOGIN_FALHA');
      expect(falhas).toHaveLength(2);
      expect(falhas[0]).toMatchObject({ atorId: ana.id });
      expect(falhas[1].atorId).toBeNull();
      const bruto = JSON.stringify(await prisma.registroAuditoria.findMany());
      for (const proibido of ['senha-errada-secreta-999', 'outra-senha-secreta-777', SENHA, 'ana@teste.com', 'fantasma@teste.com']) {
        expect(bruto).not.toContain(proibido);
      }
      expect(falhas[0].detalhes).toMatchObject({ emailHash: expect.stringMatching(/^[0-9a-f]{64}$/), motivo: 'senha_incorreta' });
      expect(falhas[1].detalhes).toMatchObject({ motivo: 'conta_inexistente' });
      expect(falhas[0].ip).toBeTruthy();
      expect(await registros('LOGIN_OK')).toHaveLength(1);
      expect(await registros('CADASTRO')).toHaveLength(1);
    });

    it('é imutável no banco: UPDATE e DELETE direto falham; a limpeza por TRUNCATE continua possível', async () => {
      await cadastrar('Ana', 'ana@teste.com', 'ORGANIZADOR');
      const [reg] = await registros('CADASTRO');
      await expect(prisma.$executeRaw`UPDATE registros_auditoria SET acao = 'LOGIN_OK' WHERE id = ${reg.id}::uuid`).rejects.toThrow(/imutável/);
      await expect(prisma.$executeRaw`DELETE FROM registros_auditoria WHERE id = ${reg.id}::uuid`).rejects.toThrow(/imutável/);
      await expect(prisma.$executeRaw`DELETE FROM registros_auditoria`).rejects.toThrow(/imutável/);
      await expect(prisma.registroAuditoria.update({ where: { id: reg.id }, data: { ip: '1.1.1.1' } })).rejects.toThrow();
      expect(await prisma.registroAuditoria.count()).toBe(1);
      await prisma.$executeRawUnsafe('TRUNCATE TABLE registros_auditoria');
      expect(await prisma.registroAuditoria.count()).toBe(0);
    });

    it('registra recuperação (pedido e conclusão), troca de senha e ações do admin', async () => {
      const ana = await cadastrar('Ana', 'ana@teste.com', 'ORGANIZADOR');
      const forn = await cadastrar('Fornecedor Flor', 'forn@teste.com', 'FORNECEDOR');
      const admin = await criarAdmin();

      await http().post('/auth/recuperar-senha').send({ email: 'ana@teste.com' }).expect(202);
      const link = mail.enviar.mock.calls[0][0].texto as string;
      const token = /token=([\w-]+)/.exec(link)![1];
      await http().post('/auth/redefinir-senha').send({ token, novaSenha: 'NovaSenhaForte456!' }).expect(204);
      const login = await http().post('/auth/login').send({ email: 'ana@teste.com', senha: 'NovaSenhaForte456!' }).expect(200);
      await http().post('/auth/alterar-senha').set(auth(login.body.accessToken)).send({ senhaAtual: 'NovaSenhaForte456!', novaSenha: 'OutraSenhaForte789!' }).expect(200);

      const perfil = await http().put('/fornecedores/meu-perfil').set(auth(forn.token)).send({ nomeComercial: 'Buffet', descricao: 'Buffet', municipioId: 3509502 });
      await http().post(`/admin/fornecedores/${perfil.body.id}/aprovar`).set(auth(admin.token)).expect(200);
      await http().post(`/admin/fornecedores/${perfil.body.id}/suspender`).set(auth(admin.token)).send({ motivo: 'Denúncia confirmada' }).expect(200);
      await http().post(`/admin/fornecedores/${perfil.body.id}/rejeitar`).set(auth(admin.token)).send({ motivo: 'Dados incompletos' }).expect(200);

      expect(await registros('RECUPERACAO_SOLICITADA')).toHaveLength(1);
      expect(await registros('RECUPERACAO_CONCLUIDA')).toHaveLength(1);
      expect(await registros('SENHA_ALTERADA')).toHaveLength(1);
      for (const acao of ['ADMIN_FORNECEDOR_APROVADO', 'ADMIN_FORNECEDOR_SUSPENSO', 'ADMIN_FORNECEDOR_REJEITADO']) {
        const r = await registros(acao);
        expect(r).toHaveLength(1);
        expect(r[0]).toMatchObject({ atorId: admin.id, alvoTipo: 'perfil_fornecedor', alvoId: perfil.body.id });
      }
      expect((await registros('RECUPERACAO_CONCLUIDA'))[0].atorId).toBe(ana.id);
      // o token de recuperação nunca aparece
      expect(JSON.stringify(await prisma.registroAuditoria.findMany())).not.toContain(token);
    });

    it('registra aceite de proposta, cancelamentos e equipe', async () => {
      const dono = await cadastrar('Dono', 'dono@teste.com', 'ORGANIZADOR');
      const membro = await cadastrar('Maria', 'membro@teste.com', 'ORGANIZADOR');
      const forn = await cadastrar('Fornecedor', 'forn@teste.com', 'FORNECEDOR');
      const perfil = await http().put('/fornecedores/meu-perfil').set(auth(forn.token)).send({ nomeComercial: 'Buffet', descricao: 'Buffet', municipioId: 3509502 });
      await prisma.perfilFornecedor.update({ where: { id: perfil.body.id }, data: { statusAprovacao: 'APROVADO' } });
      const futuro = (dias: number) => new Date(Date.now() + dias * 86_400_000).toISOString();
      const ev1 = await http().post('/eventos').set(auth(dono.token)).send({ nome: 'Casamento', data: futuro(40), municipioId: 3509502 });
      const ev2 = await http().post('/eventos').set(auth(dono.token)).send({ nome: 'Aniversário', data: futuro(50), municipioId: 3509502 });

      const sol = await http().post('/solicitacoes').set(auth(dono.token)).send({ eventoId: ev1.body.id, fornecedorId: perfil.body.id, mensagem: 'Preciso de orçamento' });
      const prop = await http().post(`/solicitacoes/${sol.body.id}/propostas`).set(auth(forn.token)).send({ valor: 1000, descricao: 'Proposta', validaAte: futuro(10) });
      const contratacao = await http().post(`/propostas/${prop.body.id}/aceitar`).set(auth(dono.token)).expect(200);
      await http().post(`/contratacoes/${contratacao.body.id}/pagar-sinal`).set(auth(dono.token)).send({ forma: 'PIX' }).expect(200);
      await http().post(`/contratacoes/${contratacao.body.id}/cancelar`).set(auth(forn.token)).send({ motivo: 'Imprevisto' }).expect(200);
      await http().post(`/eventos/${ev2.body.id}/cancelar`).set(auth(dono.token)).expect(200);

      await http().post(`/eventos/${ev1.body.id}/equipe/convites`).set(auth(dono.token)).send({ email: 'membro@teste.com' }).expect(202);
      const convite = (await http().get('/convites').set(auth(membro.token))).body[0].id;
      await http().post(`/convites/${convite}/aceitar`).set(auth(membro.token)).expect(204);
      await http().post(`/eventos/${ev1.body.id}/equipe/sair`).set(auth(membro.token)).expect(204);
      await http().post(`/eventos/${ev1.body.id}/equipe/convites`).set(auth(dono.token)).send({ email: 'membro@teste.com' }).expect(202);
      const convite2 = (await http().get('/convites').set(auth(membro.token))).body[0].id;
      await http().post(`/convites/${convite2}/recusar`).set(auth(membro.token)).expect(204);
      await http().post(`/eventos/${ev1.body.id}/equipe/convites`).set(auth(dono.token)).send({ email: 'membro@teste.com' }).expect(202);
      await http().post(`/convites/${(await http().get('/convites').set(auth(membro.token))).body[0].id}/aceitar`).set(auth(membro.token)).expect(204);
      const linha = await prisma.membroEvento.findFirstOrThrow({ where: { eventoId: ev1.body.id } });
      await http().delete(`/eventos/${ev1.body.id}/equipe/${linha.id}`).set(auth(dono.token)).expect(204);

      expect((await registros('PROPOSTA_ACEITA'))[0]).toMatchObject({ atorId: dono.id, alvoTipo: 'contratacao', alvoId: contratacao.body.id });
      expect((await registros('CONTRATACAO_CANCELADA'))[0]).toMatchObject({ atorId: forn.id, alvoId: contratacao.body.id });
      expect((await registros('EVENTO_CANCELADO'))[0]).toMatchObject({ atorId: dono.id, alvoId: ev2.body.id });
      expect(await registros('EQUIPE_CONVITE')).toHaveLength(3);
      expect(await registros('EQUIPE_ACEITE')).toHaveLength(2);
      expect(await registros('EQUIPE_RECUSA')).toHaveLength(1);
      expect(await registros('EQUIPE_SAIDA')).toHaveLength(1);
      expect(await registros('EQUIPE_REMOCAO')).toHaveLength(1);
    });

    it('falha ao gravar auditoria não derruba a ação do usuário', async () => {
      const erro = jest.spyOn(prisma.registroAuditoria, 'create').mockRejectedValueOnce(new Error('banco indisponível'));
      await http().post('/auth/cadastro').send({ nome: 'Ana', email: 'ana@teste.com', senha: SENHA, perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      }).expect(201);
      expect(erro).toHaveBeenCalled();
      erro.mockRestore();
      expect(await prisma.usuario.count()).toBe(1);
    });
  });

  describe('GET /admin/auditoria', () => {
    it('só ADMIN; paginado, com filtros por ação, ator e período', async () => {
      const ana = await cadastrar('Ana', 'ana@teste.com', 'ORGANIZADOR');
      const admin = await criarAdmin();
      await http().post('/auth/login').send({ email: 'ana@teste.com', senha: 'errada-errada' }).expect(401);

      await http().get('/admin/auditoria').expect(401);
      await http().get('/admin/auditoria').set(auth(ana.token)).expect(403);

      const todos = await http().get('/admin/auditoria?porPagina=2').set(auth(admin.token)).expect(200);
      expect(todos.body.dados).toHaveLength(2);
      expect(todos.body.total).toBeGreaterThanOrEqual(3);
      expect(todos.body.totalPaginas).toBeGreaterThanOrEqual(2);

      const falhas = await http().get('/admin/auditoria?acao=LOGIN_FALHA').set(auth(admin.token)).expect(200);
      expect(falhas.body.dados).toHaveLength(1);
      expect(falhas.body.dados[0]).toMatchObject({ acao: 'LOGIN_FALHA', atorId: ana.id, atorNome: 'Ana' });

      const doAdmin = await http().get(`/admin/auditoria?atorId=${admin.id}`).set(auth(admin.token)).expect(200);
      expect(doAdmin.body.dados.every((r: { atorId: string }) => r.atorId === admin.id)).toBe(true);

      const futuro = new Date(Date.now() + 86_400_000).toISOString();
      const vazio = await http().get(`/admin/auditoria?de=${futuro}`).set(auth(admin.token)).expect(200);
      expect(vazio.body.total).toBe(0);
      const passado = new Date(Date.now() - 86_400_000).toISOString();
      expect((await http().get(`/admin/auditoria?de=${passado}&ate=${futuro}`).set(auth(admin.token))).body.total).toBeGreaterThanOrEqual(3);

      await http().get('/admin/auditoria?acao=NAO_EXISTE').set(auth(admin.token)).expect(400);
      await http().get(`/admin/auditoria?de=${futuro}&ate=${passado}`).set(auth(admin.token)).expect(400);
      await http().get('/admin/auditoria?porPagina=500').set(auth(admin.token)).expect(400);
    });
  });

  describe('Sessões: troca de senha e bloqueio', () => {
    it('token antigo cai com 401 depois de redefinir a senha', async () => {
      const ana = await cadastrar('Ana', 'ana@teste.com', 'ORGANIZADOR');
      await http().get('/auth/me').set(auth(ana.token)).expect(200);

      await http().post('/auth/recuperar-senha').send({ email: 'ana@teste.com' }).expect(202);
      const token = /token=([\w-]+)/.exec(mail.enviar.mock.calls[0][0].texto as string)![1];
      await http().post('/auth/redefinir-senha').send({ token, novaSenha: 'NovaSenhaForte456!' }).expect(204);

      await http().get('/auth/me').set(auth(ana.token)).expect(401);
      const novo = await http().post('/auth/login').send({ email: 'ana@teste.com', senha: 'NovaSenhaForte456!' }).expect(200);
      await http().get('/auth/me').set(auth(novo.body.accessToken)).expect(200);
    });

    it('alterar-senha derruba os outros tokens e devolve sessão nova; senha atual errada é recusada', async () => {
      const ana = await cadastrar('Ana', 'ana@teste.com', 'ORGANIZADOR');
      await http().post('/auth/alterar-senha').set(auth(ana.token)).send({ senhaAtual: 'errada', novaSenha: 'NovaSenhaForte456!' }).expect(400);
      await http().get('/auth/me').set(auth(ana.token)).expect(200);

      const r = await http().post('/auth/alterar-senha').set(auth(ana.token)).send({ senhaAtual: SENHA, novaSenha: 'NovaSenhaForte456!' }).expect(200);
      await http().get('/auth/me').set(auth(ana.token)).expect(401);
      await http().get('/auth/me').set(auth(r.body.accessToken)).expect(200);
      await http().post('/auth/login').send({ email: 'ana@teste.com', senha: SENHA }).expect(401);
      await http().post('/auth/alterar-senha').send({ senhaAtual: SENHA, novaSenha: 'x'.repeat(10) }).expect(401);
    });

    it('conta bloqueada não loga (mesma mensagem), perde a sessão e some do marketplace; desbloquear restaura', async () => {
      const admin = await criarAdmin();
      const forn = await cadastrar('Fornecedor Flor', 'forn@teste.com', 'FORNECEDOR');
      const org = await cadastrar('Org', 'org@teste.com', 'ORGANIZADOR');
      const perfil = await http().put('/fornecedores/meu-perfil').set(auth(forn.token)).send({ nomeComercial: 'Buffet Flor', descricao: 'Buffet', municipioId: 3509502 });
      await prisma.perfilFornecedor.update({ where: { id: perfil.body.id }, data: { statusAprovacao: 'APROVADO' } });
      expect((await http().get('/fornecedores').set(auth(org.token))).body.dados).toHaveLength(1);

      const erroSenhaErrada = await http().post('/auth/login').send({ email: 'forn@teste.com', senha: 'errada-errada' }).expect(401);
      const bloqueio = await http().post(`/admin/usuarios/${forn.id}/bloquear`).set(auth(admin.token)).send({ motivo: 'Fraude comprovada' }).expect(200);
      expect(bloqueio.body).toMatchObject({ id: forn.id, motivoBloqueio: 'Fraude comprovada' });
      expect(bloqueio.body.bloqueadoEm).toBeTruthy();
      expect(bloqueio.body).not.toHaveProperty('senhaHash');

      await http().get('/auth/me').set(auth(forn.token)).expect(401); // sessão caiu
      const bloqueado = await http().post('/auth/login').send({ email: 'forn@teste.com', senha: SENHA }).expect(401);
      expect(bloqueado.body.message).toBe(erroSenhaErrada.body.message); // mesma mensagem genérica
      expect((await registros('LOGIN_FALHA')).some((r) => (r.detalhes as { motivo?: string })?.motivo === 'conta_bloqueada')).toBe(true);
      expect((await http().get('/fornecedores').set(auth(org.token))).body.dados).toHaveLength(0);
      await http().get(`/fornecedores/${perfil.body.id}`).set(auth(org.token)).expect(404);
      expect((await registros('ADMIN_USUARIO_BLOQUEADO'))[0]).toMatchObject({ atorId: admin.id, alvoId: forn.id });

      await http().post(`/admin/usuarios/${forn.id}/desbloquear`).set(auth(admin.token)).expect(200);
      await http().get('/auth/me').set(auth(forn.token)).expect(401); // o token antigo continua inválido
      const volta = await http().post('/auth/login').send({ email: 'forn@teste.com', senha: SENHA }).expect(200);
      await http().get('/auth/me').set(auth(volta.body.accessToken)).expect(200);
      expect((await http().get('/fornecedores').set(auth(org.token))).body.dados).toHaveLength(1);
      expect(await registros('ADMIN_USUARIO_DESBLOQUEADO')).toHaveLength(1);
    });

    it('bloqueio: não pode bloquear a si mesmo nem outro ADMIN; usuário inexistente é 404; motivo é obrigatório', async () => {
      const admin = await criarAdmin();
      const outroAdmin = await prisma.usuario.create({ data: { nome: 'Outro Admin', email: 'admin2@teste.com', senhaHash: 'x', perfil: 'ADMIN' } });
      const org = await cadastrar('Org', 'org@teste.com', 'ORGANIZADOR');
      await http().post(`/admin/usuarios/${admin.id}/bloquear`).set(auth(admin.token)).send({ motivo: 'Teste de si' }).expect(400);
      await http().post(`/admin/usuarios/${outroAdmin.id}/bloquear`).set(auth(admin.token)).send({ motivo: 'Teste de admin' }).expect(400);
      await http().post('/admin/usuarios/6f1f4a0e-5a45-4a3e-9d54-0f5e3b1a1111/bloquear').set(auth(admin.token)).send({ motivo: 'Inexistente' }).expect(404);
      await http().post(`/admin/usuarios/${org.id}/bloquear`).set(auth(admin.token)).send({ motivo: 'x' }).expect(400);
      await http().post(`/admin/usuarios/${org.id}/bloquear`).set(auth(admin.token)).send({ motivo: 'Motivo válido', perfil: 'ADMIN' }).expect(400);
      expect(await prisma.usuario.count({ where: { bloqueadoEm: { not: null } } })).toBe(0);
    });

    it('GET /admin/usuarios: paginado, busca por nome e e-mail, sem senha', async () => {
      const admin = await criarAdmin();
      await cadastrar('Maria Souza', 'maria@exemplo.com', 'ORGANIZADOR');
      await cadastrar('João Lima', 'joao@teste.com', 'FORNECEDOR');
      const todos = await http().get('/admin/usuarios?porPagina=2').set(auth(admin.token)).expect(200);
      expect(todos.body.dados).toHaveLength(2);
      expect(todos.body.total).toBe(3);
      expect(JSON.stringify(todos.body)).not.toMatch(/senhaHash|scrypt\$/);
      const porNome = await http().get('/admin/usuarios?busca=maria').set(auth(admin.token)).expect(200);
      expect(porNome.body.dados.map((u: { nome: string }) => u.nome)).toEqual(['Maria Souza']);
      const porEmail = await http().get('/admin/usuarios?busca=TESTE.COM').set(auth(admin.token)).expect(200);
      expect(porEmail.body.total).toBe(2);
    });

    it('não-admin recebe 403 em todas as rotas novas do admin', async () => {
      const org = await cadastrar('Org', 'org@teste.com', 'ORGANIZADOR');
      const forn = await cadastrar('Forn', 'forn@teste.com', 'FORNECEDOR');
      for (const token of [org.token, forn.token]) {
        await http().get('/admin/usuarios').set(auth(token)).expect(403);
        await http().post(`/admin/usuarios/${org.id}/bloquear`).set(auth(token)).send({ motivo: 'Tentativa' }).expect(403);
        await http().post(`/admin/usuarios/${org.id}/desbloquear`).set(auth(token)).expect(403);
        await http().get('/admin/auditoria').set(auth(token)).expect(403);
      }
      await http().get('/admin/usuarios').expect(401);
    });
  });

  describe('E-mail por SMTP (transporte mockado, sem rede)', () => {
    const variaveis = { EMAIL_MODO: 'smtp', SMTP_HOST: 'smtp.exemplo.com', SMTP_PORT: '587', SMTP_REMETENTE: 'Eventos <nao-responda@exemplo.com>' };
    let appSmtp: INestApplication;

    beforeAll(async () => {
      // MailService real, configurado para SMTP, com o transporte do nodemailer mockado (sem rede).
      appSmtp = await criarApp(new MailService(new ConfigService(variaveis)));
    });

    afterAll(async () => {
      await appSmtp?.close();
    });

    beforeEach(() => sendMail.mockReset());

    it('envia o link de recuperação pelo transporte SMTP', async () => {
      sendMail.mockResolvedValue({ messageId: 'x' });
      await request(appSmtp.getHttpServer()).post('/auth/cadastro').send({ nome: 'Ana', email: 'ana@teste.com', senha: SENHA, perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      }).expect(201);
      await request(appSmtp.getHttpServer()).post('/auth/recuperar-senha').send({ email: 'ana@teste.com' }).expect(202);
      expect(sendMail).toHaveBeenCalledTimes(1);
      expect(sendMail.mock.calls[0][0]).toMatchObject({ from: variaveis.SMTP_REMETENTE, to: 'ana@teste.com', subject: 'Recuperação de senha' });
      expect(sendMail.mock.calls[0][0].text).toContain('/auth/redefinir-senha?token=');
    });

    it('falha no SMTP não vaza: a resposta continua 202, igual à de e-mail inexistente', async () => {
      sendMail.mockRejectedValue(new Error('535 credenciais SMTP secretas inválidas'));
      await request(appSmtp.getHttpServer()).post('/auth/cadastro').send({ nome: 'Ana', email: 'ana@teste.com', senha: SENHA, perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      }).expect(201);
      const existe = await request(appSmtp.getHttpServer()).post('/auth/recuperar-senha').send({ email: 'ana@teste.com' }).expect(202);
      const inexistente = await request(appSmtp.getHttpServer()).post('/auth/recuperar-senha').send({ email: 'ninguem@teste.com' }).expect(202);
      expect(existe.body).toEqual(inexistente.body);
      expect(JSON.stringify(existe.body)).not.toContain('SMTP');
    });
  });
});
