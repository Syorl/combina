import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { RequestAutenticada } from './jwt-auth.guard';
import { JwtAuthGuard } from './jwt-auth.guard';

/**
 * Autenticação opcional: com um token válido preenche `request.usuario`; sem token ou com token inválido
 * a requisição segue como anônima (a rota decide o que um anônimo pode ver).
 */
@Injectable()
export class JwtOpcionalGuard implements CanActivate {
  constructor(private readonly jwt: JwtAuthGuard) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestAutenticada>();
    if (!request.headers.authorization) return true;
    try {
      await this.jwt.canActivate(context);
    } catch {
      // token inválido: trata como anônimo
    }
    return true;
  }
}
