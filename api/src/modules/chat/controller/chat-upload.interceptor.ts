import {
  BadRequestException,
  CallHandler,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import multer, { memoryStorage } from 'multer';
import { Observable } from 'rxjs';
import { TAMANHO_MAXIMO_PDF, MAXIMO_ANEXOS_POR_MENSAGEM } from '../service/armazenamento-anexos.service';

@Injectable()
export class ChatUploadInterceptor implements NestInterceptor {
  private readonly upload = multer({
    storage: memoryStorage(),
    limits: {
      fileSize: TAMANHO_MAXIMO_PDF,
      files: MAXIMO_ANEXOS_POR_MENSAGEM,
    },
  }).any();

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();

    const contentType = req.headers['content-type'] ?? '';
    if (!contentType.includes('multipart/form-data')) {
      return next.handle();
    }

    return new Observable((subscriber) => {
      this.upload(req, res, (erro: any) => {
        if (erro) {
          if (erro instanceof multer.MulterError) {
            if (erro.code === 'LIMIT_FILE_SIZE') {
              subscriber.error(
                new HttpException('O arquivo excede o tamanho máximo permitido.', HttpStatus.PAYLOAD_TOO_LARGE),
              );
              return;
            }
            if (erro.code === 'LIMIT_FILE_COUNT') {
              subscriber.error(
                new BadRequestException(`A mensagem pode ter no máximo ${MAXIMO_ANEXOS_POR_MENSAGEM} anexos.`),
              );
              return;
            }
          }
          subscriber.error(new BadRequestException(erro.message || 'Falha no processamento do anexo.'));
          return;
        }

        next.handle().subscribe({
          next: (v) => subscriber.next(v),
          error: (e) => subscriber.error(e),
          complete: () => subscriber.complete(),
        });
      });
    });
  }
}
