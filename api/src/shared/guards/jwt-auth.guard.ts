import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';

export interface UsuarioAutenticado {
  id: string;
  perfil: string;
}

export interface RequestAutenticada extends Request {
  usuario: UsuarioAutenticado;
}

interface PayloadJwt {
  sub: string;
  perfil: string;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestAutenticada>();
    const [tipo, token] = request.headers.authorization?.split(' ') ?? [];
    if (tipo !== 'Bearer' || !token) {
      throw new UnauthorizedException('Token de acesso ausente');
    }
    try {
      const payload = await this.jwt.verifyAsync<PayloadJwt>(token);
      request.usuario = { id: payload.sub, perfil: payload.perfil };
    } catch {
      throw new UnauthorizedException('Token de acesso inválido ou expirado');
    }
    return true;
  }
}
