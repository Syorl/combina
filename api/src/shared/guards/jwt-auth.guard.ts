import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';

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
  /** Versão da sessão no momento do login; tokens antigos (sem `v`) valem como versão 0. */
  v?: number;
}

const NAO_AUTENTICADO = 'Token de acesso inválido ou expirado';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<RequestAutenticada>();
    const [tipo, token] = request.headers.authorization?.split(' ') ?? [];
    if (tipo !== 'Bearer' || !token) {
      throw new UnauthorizedException('Token de acesso ausente');
    }
    let payload: PayloadJwt;
    try {
      payload = await this.jwt.verifyAsync<PayloadJwt>(token);
    } catch {
      throw new UnauthorizedException(NAO_AUTENTICADO);
    }

    // Sessão válida = conta existe, não está bloqueada e a versão do token é a atual
    // (troca/redefinição de senha e bloqueio incrementam a versão e derrubam os tokens anteriores).
    const usuario = await this.prisma.usuario.findUnique({
      where: { id: payload.sub },
      select: { id: true, perfil: true, versaoSessao: true, bloqueadoEm: true },
    });
    if (!usuario || usuario.bloqueadoEm || usuario.versaoSessao !== (payload.v ?? 0)) {
      throw new UnauthorizedException(NAO_AUTENTICADO);
    }
    request.usuario = { id: usuario.id, perfil: usuario.perfil };
    return true;
  }
}
