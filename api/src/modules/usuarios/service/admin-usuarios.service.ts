import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PerfilUsuario, Prisma } from '../../../generated/prisma/client';
import type { RespostaPaginada } from '../../../shared/dto/paginacao.dto';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import type { FiltroUsuariosDto } from '../dto/admin-usuarios.dto';

/** Projeção para o admin: nunca inclui senha nem hash. */
const SELECT_USUARIO_ADMIN = {
  id: true,
  nome: true,
  email: true,
  fotoUrl: true,
  perfil: true,
  criadoEm: true,
  bloqueadoEm: true,
  motivoBloqueio: true,
} as const satisfies Prisma.UsuarioSelect;

export type UsuarioAdmin = Prisma.UsuarioGetPayload<{ select: typeof SELECT_USUARIO_ADMIN }>;

@Injectable()
export class AdminUsuariosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async listar(filtro: FiltroUsuariosDto): Promise<RespostaPaginada<UsuarioAdmin>> {
    const pagina = filtro.pagina ?? 1;
    const porPagina = filtro.porPagina ?? 10;
    const where: Prisma.UsuarioWhereInput = filtro.busca
      ? {
          OR: [
            { nome: { contains: filtro.busca, mode: 'insensitive' } },
            { email: { contains: filtro.busca, mode: 'insensitive' } },
          ],
        }
      : {};
    const [dados, total] = await Promise.all([
      this.prisma.usuario.findMany({
        where,
        select: SELECT_USUARIO_ADMIN,
        orderBy: [{ criadoEm: 'desc' }, { id: 'asc' }],
        skip: (pagina - 1) * porPagina,
        take: porPagina,
      }),
      this.prisma.usuario.count({ where }),
    ]);
    return { dados, total, pagina, porPagina, totalPaginas: Math.ceil(total / porPagina) || 1 };
  }

  /**
   * Bloqueia a conta: não loga mais (mesma mensagem genérica do login errado) e os tokens existentes caem
   * na hora, porque a versão da sessão sobe. Não vale para si mesmo nem para outro ADMIN.
   */
  async bloquear(adminId: string, usuarioId: string, motivo: string): Promise<UsuarioAdmin> {
    const alvo = await this.prisma.usuario.findUnique({ where: { id: usuarioId }, select: { id: true, perfil: true, bloqueadoEm: true } });
    if (!alvo) throw new NotFoundException('Usuário não encontrado');
    if (alvo.id === adminId) throw new BadRequestException('Você não pode bloquear a própria conta');
    if (alvo.perfil === PerfilUsuario.ADMIN) throw new BadRequestException('Contas de administrador não podem ser bloqueadas');
    if (alvo.bloqueadoEm) return this.buscar(usuarioId);

    const atualizado = await this.prisma.usuario.update({
      where: { id: usuarioId },
      data: { bloqueadoEm: new Date(), motivoBloqueio: motivo, versaoSessao: { increment: 1 } },
      select: SELECT_USUARIO_ADMIN,
    });
    await this.auditoria.registrar({
      acao: 'ADMIN_USUARIO_BLOQUEADO',
      atorId: adminId,
      alvoTipo: 'usuario',
      alvoId: usuarioId,
      detalhes: { motivo },
    });
    return atualizado;
  }

  async desbloquear(adminId: string, usuarioId: string): Promise<UsuarioAdmin> {
    const alvo = await this.prisma.usuario.findUnique({ where: { id: usuarioId }, select: { id: true, bloqueadoEm: true } });
    if (!alvo) throw new NotFoundException('Usuário não encontrado');
    if (!alvo.bloqueadoEm) return this.buscar(usuarioId);

    const atualizado = await this.prisma.usuario.update({
      where: { id: usuarioId },
      data: { bloqueadoEm: null, motivoBloqueio: null },
      select: SELECT_USUARIO_ADMIN,
    });
    await this.auditoria.registrar({ acao: 'ADMIN_USUARIO_DESBLOQUEADO', atorId: adminId, alvoTipo: 'usuario', alvoId: usuarioId });
    return atualizado;
  }

  private buscar(id: string): Promise<UsuarioAdmin> {
    return this.prisma.usuario.findUniqueOrThrow({ where: { id }, select: SELECT_USUARIO_ADMIN });
  }
}
