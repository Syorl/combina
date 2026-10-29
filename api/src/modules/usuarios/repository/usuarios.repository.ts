import { Injectable } from '@nestjs/common';
import type { PerfilUsuario, Usuario } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export interface NovoUsuario {
  nome: string;
  email: string;
  senhaHash: string;
  perfil: PerfilUsuario;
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

  criar(dados: NovoUsuario): Promise<Usuario> {
    return this.prisma.usuario.create({ data: dados });
  }
}
