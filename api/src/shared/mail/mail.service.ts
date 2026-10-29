import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface Email {
  para: string;
  assunto: string;
  texto: string;
}

/**
 * Envio de e-mail. No MVP só existe o modo `simulado`, que escreve a mensagem no log
 * da API; um provedor real (SMTP, SES etc.) entra aqui sem mudar quem chama.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly config: ConfigService) {}

  async enviar(email: Email): Promise<void> {
    const modo = this.config.get<string>('EMAIL_MODO', 'simulado');
    if (modo !== 'simulado') {
      throw new Error(`EMAIL_MODO não suportado: ${modo}`);
    }
    this.logger.log(`[e-mail simulado] para=${email.para} assunto="${email.assunto}"\n${email.texto}`);
  }
}
