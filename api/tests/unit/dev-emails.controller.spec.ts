import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DevEmailsController } from '../../src/modules/emails/controller/dev-emails.controller';
import { EmailsService, MODELOS_VALIDOS } from '../../src/modules/emails/service/emails.service';
import { MailService } from '../../src/shared/mail/mail.service';

describe('DevEmailsController (Unitário)', () => {
  let controller: DevEmailsController;
  let emailsService: EmailsService;
  let configService: ConfigService;
  let mailService: MailService;
  const envOriginal = process.env.NODE_ENV;

  beforeEach(() => {
    process.env.NODE_ENV = 'development';
    configService = new ConfigService({
      SITE_URL: 'http://localhost:3000',
      EMAIL_MODO: 'simulado',
    });
    mailService = new MailService(configService);
    emailsService = new EmailsService(configService, mailService);
    controller = new DevEmailsController(emailsService);
  });

  afterEach(() => {
    process.env.NODE_ENV = envOriginal;
  });

  it('lista todos os modelos disponíveis na rota index fora de produção', () => {
    let cabecalho = '';
    let corpoEnviado = '';
    const resMock: any = {
      setHeader: (chave: string, valor: string) => {
        if (chave === 'Content-Type') cabecalho = valor;
      },
      send: (html: string) => {
        corpoEnviado = html;
      },
    };

    controller.listarModelos(resMock);

    expect(cabecalho).toContain('text/html');
    expect(corpoEnviado).toContain('Pré-visualização de E-mails — Combina');
    for (const modelo of MODELOS_VALIDOS) {
      expect(corpoEnviado).toContain(`/dev/emails/${modelo}`);
    }
  });

  it('renderiza modelo com dados de exemplo com Content-Type text/html', () => {
    let cabecalho = '';
    let corpoEnviado = '';
    const resMock: any = {
      setHeader: (chave: string, valor: string) => {
        if (chave === 'Content-Type') cabecalho = valor;
      },
      send: (html: string) => {
        corpoEnviado = html;
      },
    };

    controller.renderizarModelo('boas-vindas', resMock);

    expect(cabecalho).toContain('text/html');
    expect(corpoEnviado).toContain('Mariana Silva');
    expect(corpoEnviado).toContain('Combina');
  });

  it('lança NotFoundException para modelo inexistente', () => {
    const resMock: any = {
      setHeader: jest.fn(),
      send: jest.fn(),
    };

    expect(() => controller.renderizarModelo('modelo-desconhecido', resMock)).toThrow(
      NotFoundException,
    );
  });

  it('bloqueia acesso com NotFoundException quando em produção (NODE_ENV=production)', () => {
    process.env.NODE_ENV = 'production';
    const resMock: any = {
      setHeader: jest.fn(),
      send: jest.fn(),
    };

    expect(() => controller.listarModelos(resMock)).toThrow(NotFoundException);
    expect(() => controller.renderizarModelo('boas-vindas', resMock)).toThrow(NotFoundException);
  });
});
