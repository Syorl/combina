import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';

export interface Email {
  para: string;
  assunto: string;
  texto: string;
  html?: string;
}

const TIMEOUT_CONEXAO_MS = 5_000;
const TIMEOUT_SOCKET_MS = 10_000;

/**
 * Envio de e-mail. `EMAIL_MODO=simulado` escreve a mensagem no log da API (desenvolvimento);
 * `EMAIL_MODO=smtp` envia por um servidor SMTP genérico configurado por `SMTP_*`.
 * Em caso de falha o erro é lançado para o chamador decidir (a recuperação de senha, por exemplo,
 * registra no log e continua respondendo 202, sem vazar nada ao usuário).
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporte?: Transporter;
  private readonly emailsSimulados: Email[] = [];

  constructor(private readonly config: ConfigService) {}

  async enviar(email: Email): Promise<void> {
    const modo = this.config.get<string>('EMAIL_MODO', 'simulado');
    if (modo === 'simulado') {
      this.emailsSimulados.push(email);
      this.logger.log(`[e-mail simulado] para=${email.para} assunto="${email.assunto}"\n${email.texto}`);
      return;
    }
    if (modo !== 'smtp') {
      throw new Error(`EMAIL_MODO não suportado: ${modo}`);
    }
    await this.obterTransporte().sendMail({
      from: this.config.getOrThrow<string>('SMTP_REMETENTE'),
      to: email.para,
      subject: email.assunto,
      text: email.texto,
      ...(email.html ? { html: email.html } : {}),
    });
  }

  private obterTransporte(): Transporter {
    if (!this.transporte) {
      const usuario = this.config.get<string>('SMTP_USUARIO');
      this.transporte = createTransport({
        host: this.config.getOrThrow<string>('SMTP_HOST'),
        port: Number(this.config.getOrThrow<string>('SMTP_PORT')),
        secure: this.config.get<string>('SMTP_SEGURO', 'false') === 'true',
        ...(usuario && { auth: { user: usuario, pass: this.config.getOrThrow<string>('SMTP_SENHA') } }),
        connectionTimeout: TIMEOUT_CONEXAO_MS,
        greetingTimeout: TIMEOUT_CONEXAO_MS,
        socketTimeout: TIMEOUT_SOCKET_MS,
      });
    }
    return this.transporte;
  }

  obterEmailsSimulados(): Email[] {
    return [...this.emailsSimulados];
  }

  limparEmailsSimulados(): void {
    this.emailsSimulados.length = 0;
  }
}
