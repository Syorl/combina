import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ErrosSistemaService } from '../service/erros-sistema.service';

@Catch()
export class ErrosSistemaFilter implements ExceptionFilter {
  constructor(private readonly errosService: ErrosSistemaService) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const res = exception instanceof HttpException ? exception.getResponse() : null;
    let mensagem = 'Erro interno do servidor';

    if (typeof res === 'string') {
      mensagem = res;
    } else if (res && typeof res === 'object') {
      const msg = (res as any).message;
      mensagem = Array.isArray(msg) ? msg.join(', ') : String(msg || (exception as any)?.message || 'Erro');
    } else if (exception instanceof Error) {
      mensagem = exception.message;
    }

    if (request && request.url) {
      this.errosService.registrarErro(
        request.method || 'GET',
        request.url,
        status,
        mensagem,
      );
    }

    if (response && typeof response.status === 'function') {
      const corpo =
        typeof res === 'object' && res !== null
          ? res
          : { statusCode: status, message: mensagem };
      response.status(status).json(corpo);
    }
  }
}
