import { Injectable } from '@nestjs/common';
import type { PerfilUsuario, Usuario } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export interface NovoUsuario {
  nome: string;
  email: string;
  senhaHash: string;
  perfil: PerfilUsuario;
  aceiteTermosVersao?: string;
  aceiteTermosEm?: Date;
}

@Injectable()
export class UsuariosRepository {
  constructor(private readonly prisma: PrismaService) {}

  buscarPorEmail(email: string): Promise<Usuario | null> {
    return this.prisma.usuario.findUnique({ where: { email } });
  }

  buscarPorId(id: string): Promise<Usuario | null> {
    return this.prisma.usuario.findUnique({ where: { id } });
  }

  /** Troca o hash e incrementa a versão da sessão (invalida os JWTs emitidos antes). */
  atualizarSenha(id: string, senhaHash: string): Promise<Usuario> {
    return this.prisma.usuario.update({ where: { id }, data: { senhaHash, versaoSessao: { increment: 1 } } });
  }

  criar(dados: NovoUsuario): Promise<Usuario> {
    return this.prisma.usuario.create({ data: dados });
  }
}
