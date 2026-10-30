import { ConfigService } from '@nestjs/config';
import { validarEnv } from '../../src/config/env.validation';
import { limiteAuth } from '../../src/config/throttle';
import { hashEmail, sanearDetalhes } from '../../src/modules/auditoria/service/auditoria.service';
import { MailService } from '../../src/shared/mail/mail.service';

const sendMail = jest.fn();
jest.mock('nodemailer', () => ({ createTransport: jest.fn(() => ({ sendMail })) }));
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createTransport } = require('nodemailer') as { createTransport: jest.Mock };

const base = { DATABASE_URL: 'postgresql://x', JWT_SECRET: 'segredo' };
const smtp = { ...base, EMAIL_MODO: 'smtp', SMTP_HOST: 'smtp.exemplo.com', SMTP_PORT: '587', SMTP_REMETENTE: 'Eventos <nao-responda@exemplo.com>' };

describe('validarEnv: e-mail', () => {
  it('aceita simulado (padrão) e smtp completo', () => {
    expect(() => validarEnv(base)).not.toThrow();
    expect(() => validarEnv({ ...base, EMAIL_MODO: 'simulado' })).not.toThrow();
    expect(() => validarEnv(smtp)).not.toThrow();
    expect(() => validarEnv({ ...smtp, SMTP_USUARIO: 'u', SMTP_SENHA: 's', SMTP_SEGURO: 'true' })).not.toThrow();
  });

  it('recusa modo desconhecido e smtp incompleto ou inválido', () => {
    expect(() => validarEnv({ ...base, EMAIL_MODO: 'ses' })).toThrow('EMAIL_MODO inválido');
    expect(() => validarEnv({ ...base, EMAIL_MODO: 'smtp' })).toThrow('SMTP_HOST, SMTP_PORT, SMTP_REMETENTE');
    expect(() => validarEnv({ ...smtp, SMTP_PORT: 'abc' })).toThrow('SMTP_PORT inválida');
    expect(() => validarEnv({ ...smtp, SMTP_PORT: '70000' })).toThrow('SMTP_PORT inválida');
    expect(() => validarEnv({ ...smtp, SMTP_USUARIO: 'u' })).toThrow('SMTP_USUARIO e SMTP_SENHA juntos');
    expect(() => validarEnv({ ...smtp, SMTP_SEGURO: 'talvez' })).toThrow('SMTP_SEGURO inválido');
  });
});

describe('THROTTLE_AUTH_LIMITE', () => {
  afterEach(() => {
    delete process.env.THROTTLE_AUTH_LIMITE;
  });

  it('padrão 5; lê o valor configurado; ignora lixo', () => {
    expect(limiteAuth()).toBe(5);
    process.env.THROTTLE_AUTH_LIMITE = '50';
    expect(limiteAuth()).toBe(50);
    process.env.THROTTLE_AUTH_LIMITE = 'abc';
    expect(limiteAuth()).toBe(5);
  });

  it('valida na inicialização e recusa mais de 100 em produção', () => {
    expect(() => validarEnv({ ...base, THROTTLE_AUTH_LIMITE: '1000' })).not.toThrow();
    expect(() => validarEnv({ ...base, NODE_ENV: 'production', THROTTLE_AUTH_LIMITE: '100' })).not.toThrow();
    expect(() => validarEnv({ ...base, NODE_ENV: 'production', THROTTLE_AUTH_LIMITE: '101' })).toThrow('alto demais');
    expect(() => validarEnv({ ...base, THROTTLE_AUTH_LIMITE: '0' })).toThrow('inválido');
    expect(() => validarEnv({ ...base, THROTTLE_AUTH_LIMITE: '2.5' })).toThrow('inválido');
  });
});

describe('MailService', () => {
  beforeEach(() => {
    sendMail.mockReset();
    createTransport.mockClear();
  });

  const servico = (env: Record<string, string>) => new MailService(new ConfigService(env));
  const email = { para: 'ana@exemplo.com', assunto: 'Olá', texto: 'Corpo' };

  it('simulado não abre conexão', async () => {
    await servico({ EMAIL_MODO: 'simulado' }).enviar(email);
    expect(createTransport).not.toHaveBeenCalled();
  });

  it('smtp envia com remetente, timeouts curtos e TLS configurável', async () => {
    sendMail.mockResolvedValue({ messageId: 'x' });
    const s = servico({
      EMAIL_MODO: 'smtp',
      SMTP_HOST: 'smtp.exemplo.com',
      SMTP_PORT: '465',
      SMTP_SEGURO: 'true',
      SMTP_USUARIO: 'usuario',
      SMTP_SENHA: 'senha-do-smtp',
      SMTP_REMETENTE: 'Eventos <nao-responda@exemplo.com>',
    });
    await s.enviar(email);
    await s.enviar(email);
    expect(createTransport).toHaveBeenCalledTimes(1); // transporte reaproveitado
    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'smtp.exemplo.com',
        port: 465,
        secure: true,
        auth: { user: 'usuario', pass: 'senha-do-smtp' },
        connectionTimeout: 5000,
        socketTimeout: 10000,
      }),
    );
    expect(sendMail).toHaveBeenCalledWith({ from: 'Eventos <nao-responda@exemplo.com>', to: 'ana@exemplo.com', subject: 'Olá', text: 'Corpo' });
  });

  it('sem usuário não envia credenciais; erro do transporte sobe para o chamador decidir', async () => {
    sendMail.mockRejectedValue(new Error('ECONNREFUSED'));
    const s = servico({ EMAIL_MODO: 'smtp', SMTP_HOST: 'h', SMTP_PORT: '25', SMTP_REMETENTE: 'a@b.com' });
    await expect(s.enviar(email)).rejects.toThrow('ECONNREFUSED');
    expect(createTransport.mock.calls[0][0]).not.toHaveProperty('auth');
  });
});

describe('Auditoria: saneamento dos detalhes', () => {
  it('descarta chaves de senha, token, hash e texto de mensagem', () => {
    const limpo = sanearDetalhes({
      senha: 'x',
      novaSenha: 'x',
      token: 'x',
      accessToken: 'x',
      senhaHash: 'x',
      texto: 'conteúdo da mensagem',
      mensagem: 'x',
      perfil: 'ORGANIZADOR',
      emailHash: 'abc',
    });
    expect(limpo).toEqual({ perfil: 'ORGANIZADOR', emailHash: 'abc' });
  });

  it('só aceita valores simples, encurta strings e devolve undefined quando nada sobra', () => {
    expect(sanearDetalhes({ a: { b: 1 }, c: [1], d: 'x'.repeat(500) })).toEqual({ d: 'x'.repeat(200) });
    expect(sanearDetalhes({ senha: 'x' })).toBeUndefined();
    expect(sanearDetalhes(undefined)).toBeUndefined();
  });

  it('hash do e-mail é estável e ignora caixa e espaços', () => {
    expect(hashEmail(' Ana@Exemplo.com ')).toBe(hashEmail('ana@exemplo.com'));
    expect(hashEmail('ana@exemplo.com')).toMatch(/^[0-9a-f]{64}$/);
  });
});
