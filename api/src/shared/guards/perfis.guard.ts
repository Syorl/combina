import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CHAVE_PERFIS } from './perfis.decorator';
import type { RequestAutenticada } from './jwt-auth.guard';

@Injectable()
export class PerfisGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const perfis = this.reflector.getAllAndOverride<string[] | undefined>(CHAVE_PERFIS, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!perfis) {
      return true;
    }
    const request = context.switchToHttp().getRequest<RequestAutenticada>();
    if (!request.usuario || !perfis.includes(request.usuario.perfil)) {
      throw new ForbiddenException('Acesso não permitido para este perfil');
    }
    return true;
  }
}
