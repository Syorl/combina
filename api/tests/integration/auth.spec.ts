import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { MailService } from '../../src/shared/mail/mail.service';

describe('Autenticação (Integração HTTP)', () => {
  let app: INestApplication;
  const mockMailService = {
    enviar: jest.fn().mockResolvedValue(undefined),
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
      .overrideProvider(MailService)
      .useValue(mockMailService)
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
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  beforeEach(() => {
    mockMailService.enviar.mockClear();
  });

  describe('POST /auth/cadastro', () => {
    it('deve cadastrar um novo usuário com sucesso e retornar sessão', async () => {
      const resposta = await request(app.getHttpServer())
        .post('/auth/cadastro')
        .send({
          nome: 'Organizador Teste',
          email: 'organizador@evento.com',
          senha: 'SenhaSegura123!',
          perfil: 'ORGANIZADOR',
          aceiteTermosVersao: '1.0',
        })
        .expect(201);

      expect(resposta.body).toHaveProperty('accessToken');
      expect(typeof resposta.body.accessToken).toBe('string');
      expect(resposta.body.usuario).toMatchObject({
        nome: 'Organizador Teste',
        email: 'organizador@evento.com',
        perfil: 'ORGANIZADOR',
      });
      expect(resposta.body.usuario).toHaveProperty('id');
      expect(resposta.body.usuario).not.toHaveProperty('senha');
      expect(resposta.body.usuario).not.toHaveProperty('senhaHash');
    });

    it('deve retornar 409 quando o e-mail já estiver cadastrado', async () => {
      await request(app.getHttpServer())
        .post('/auth/cadastro')
        .send({
          nome: 'Primeiro Cadastro',
          email: 'duplicado@evento.com',
          senha: 'SenhaSegura123!',
          perfil: 'FORNECEDOR',
          aceiteTermosVersao: '1.0',
        })
        .expect(201);

      const resposta = await request(app.getHttpServer())
        .post('/auth/cadastro')
        .send({
          nome: 'Segundo Cadastro',
          email: 'duplicado@evento.com',
          senha: 'OutraSenha456!',
          perfil: 'ORGANIZADOR',
          aceiteTermosVersao: '1.0',
        })
        .expect(409);

      expect(resposta.body.message).toBe('E-mail já cadastrado');
    });

    it('deve retornar 400 se os dados de cadastro forem inválidos', async () => {
      await request(app.getHttpServer())
        .post('/auth/cadastro')
        .send({
          nome: 'A', // nome curto demais
          email: 'invalido',
          senha: '123', // senha menor que 8 chars
          perfil: 'ADMIN', // ADMIN não permitido via cadastro público
        })
        .expect(400);
    });

    it('deve retornar 400 se contiver campos não permitidos (ValidationPipe whitelist)', async () => {
      await request(app.getHttpServer())
        .post('/auth/cadastro')
        .send({
          nome: 'Usuario Teste',
          email: 'campoextra@evento.com',
          senha: 'SenhaValida123!',
          perfil: 'ORGANIZADOR',
          aceiteTermosVersao: '1.0',
          campoInexistente: true,
        })
        .expect(400);
    });
  });

  describe('POST /auth/login', () => {
    beforeEach(async () => {
      await request(app.getHttpServer()).post('/auth/cadastro').send({
        nome: 'Usuario Login',
        email: 'login@evento.com',
        senha: 'SenhaCorreta123!',
        perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });
    });

    it('deve autenticar com sucesso e retornar accessToken e dados do usuário', async () => {
      const resposta = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'login@evento.com',
          senha: 'SenhaCorreta123!',
        })
        .expect(200);

      expect(resposta.body).toHaveProperty('accessToken');
      expect(resposta.body.usuario).toMatchObject({
        nome: 'Usuario Login',
        email: 'login@evento.com',
        perfil: 'ORGANIZADOR',
      });
    });

    it('deve retornar 401 quando a senha estiver incorreta', async () => {
      const resposta = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'login@evento.com',
          senha: 'SenhaErrada999!',
        })
        .expect(401);

      expect(resposta.body.message).toBe('E-mail ou senha inválidos');
    });

    it('deve retornar 401 quando o e-mail não existir', async () => {
      const resposta = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email: 'naoexiste@evento.com',
          senha: 'QualquerSenha123!',
        })
        .expect(401);

      expect(resposta.body.message).toBe('E-mail ou senha inválidos');
    });
  });

  describe('GET /auth/me', () => {
    let token: string;
    let usuarioId: string;

    beforeEach(async () => {
      const cadastro = await request(app.getHttpServer()).post('/auth/cadastro').send({
        nome: 'Usuario Me',
        email: 'me@evento.com',
        senha: 'MinhaSenhaSegura123!',
        perfil: 'FORNECEDOR',
        aceiteTermosVersao: '1.0',
      });

      token = cadastro.body.accessToken;
      usuarioId = cadastro.body.usuario.id;
    });

    it('deve retornar os dados do perfil quando fornecido token JWT válido', async () => {
      const resposta = await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(resposta.body).toEqual({
        id: usuarioId,
        nome: 'Usuario Me',
        email: 'me@evento.com',
        perfil: 'FORNECEDOR',
      });
    });

    it('deve retornar 401 quando requisição não possui cabeçalho Authorization', async () => {
      await request(app.getHttpServer()).get('/auth/me').expect(401);
    });

    it('deve retornar 401 quando o token for inválido ou malformado', async () => {
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', 'Bearer token-invalido-123')
        .expect(401);
    });
  });

  describe('Fluxo de recuperação e redefinição de senha', () => {
    const email = 'recuperacao@evento.com';
    const senhaInicial = 'SenhaAntiga123!';
    const novaSenha = 'NovaSenhaSuperForte456!';

    beforeEach(async () => {
      await request(app.getHttpServer()).post('/auth/cadastro').send({
        nome: 'Usuario Recuperacao',
        email,
        senha: senhaInicial,
        perfil: 'ORGANIZADOR',
        aceiteTermosVersao: '1.0',
      });
    });

    it('deve solicitar recuperação, capturar o token pelo MailService, redefinir a senha e logar', async () => {
      // 1. Solicitar recuperação de senha
      const resSolicitacao = await request(app.getHttpServer())
        .post('/auth/recuperar-senha')
        .send({ email })
        .expect(202);

      expect(resSolicitacao.body).toHaveProperty('mensagem');
      expect(mockMailService.enviar).toHaveBeenCalledTimes(1);

      const chamadaEmail = mockMailService.enviar.mock.calls[0][0];
      expect(chamadaEmail.para).toBe(email);
      expect(chamadaEmail.assunto).toBe('Recuperação de senha');

      // 2. Extrair o token a partir do link no texto do e-mail
      const match = chamadaEmail.texto.match(/token=([a-zA-Z0-9_-]+)/);
      expect(match).not.toBeNull();
      const token = match[1];
      expect(token).toBeDefined();

      // 3. Redefinir a senha com o token recebido
      await request(app.getHttpServer())
        .post('/auth/redefinir-senha')
        .send({
          token,
          novaSenha,
        })
        .expect(204);

      // 4. Garantir que não seja possível reutilizar o mesmo token
      await request(app.getHttpServer())
        .post('/auth/redefinir-senha')
        .send({
          token,
          novaSenha: 'OutraTentativa789!',
        })
        .expect(400);

      // 5. Garantir que o login com a senha antiga falha
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email,
          senha: senhaInicial,
        })
        .expect(401);

      // 6. Login com a nova senha deve funcionar com sucesso
      const resLogin = await request(app.getHttpServer())
        .post('/auth/login')
        .send({
          email,
          senha: novaSenha,
        })
        .expect(200);

      expect(resLogin.body).toHaveProperty('accessToken');
      expect(resLogin.body.usuario.email).toBe(email);
    });

    it('deve retornar 400 ao tentar redefinir senha com token inexistente ou inválido', async () => {
      await request(app.getHttpServer())
        .post('/auth/redefinir-senha')
        .send({
          token: 'token-inexistente-com-mais-de-vinte-caracteres',
          novaSenha: 'NovaSenhaValida123!',
        })
        .expect(400);
    });

    it('deve retornar 202 mesmo quando o e-mail não estiver cadastrado (sem enviar e-mail)', async () => {
      await request(app.getHttpServer())
        .post('/auth/recuperar-senha')
        .send({ email: 'nao-cadastrado@evento.com' })
        .expect(202);

      expect(mockMailService.enviar).not.toHaveBeenCalled();
    });
  });

  describe('Verificação do Throttler desativado', () => {
    it('deve permitir múltiplas requisições consecutivas sem erro 429', async () => {
      // Rotas com @Throttle(LIMITE_SENSIVEL) têm limite de 5 req/min.
      // Com o throttler desativado, 10 requisições consecutivas não devem retornar 429.
      for (let i = 0; i < 10; i++) {
        const resposta = await request(app.getHttpServer())
          .post('/auth/login')
          .send({
            email: 'inexistente@evento.com',
            senha: 'QualquerSenha123!',
          });

        expect(resposta.status).not.toBe(429);
        expect(resposta.status).toBe(401);
      }
    });
  });
});
