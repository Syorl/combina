import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import {
  AcaoAuditoria,
  PerfilUsuario,
  PublicoComunicado,
  TipoNotificacao,
} from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import { NotificacoesService } from '../../notificacoes/service/notificacoes.service';
import { CriarComunicadoDto, FiltroComunicadosDto } from '../dto/admin-comunicados.dto';

@Injectable()
export class AdminComunicadosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
    private readonly notificacoes: NotificacoesService,
  ) {}

  async criar(dto: CriarComunicadoDto, adminId?: string) {
    const agora = new Date();
    const agendadoFuturo = dto.agendadoPara && new Date(dto.agendadoPara) > agora;

    const comunicado = await this.prisma.comunicado.create({
      data: {
        publico: dto.publico,
        titulo: dto.titulo.trim(),
        texto: dto.texto.trim(),
        link: dto.link?.trim() || null,
        agendadoPara: dto.agendadoPara ? new Date(dto.agendadoPara) : null,
        enviadoEm: agendadoFuturo ? null : agora,
        criadoPorId: adminId || null,
      },
    });

    if (!agendadoFuturo) {
      await this.dispararEnvio(comunicado);
    }

    await this.auditoria.registrar({
      acao: AcaoAuditoria.ADMIN_COMUNICADO_CRIADO,
      atorId: adminId,
      alvoTipo: 'comunicado',
      alvoId: comunicado.id,
      detalhes: {
        publico: dto.publico,
        titulo: dto.titulo,
        agendado: Boolean(agendadoFuturo),
      },
    });

    return comunicado;
  }

  async listar(filtro: FiltroComunicadosDto) {
    const pagina = filtro.pagina || 1;
    const porPagina = filtro.porPagina || 20;
    const skip = (pagina - 1) * porPagina;

    const [total, dados] = await Promise.all([
      this.prisma.comunicado.count(),
      this.prisma.comunicado.findMany({
        orderBy: { criadoEm: 'desc' },
        skip,
        take: porPagina,
      }),
    ]);

    return {
      dados,
      meta: {
        total,
        pagina,
        porPagina,
        totalPaginas: Math.ceil(total / porPagina) || 1,
      },
    };
  }

  async cancelar(id: string, adminId?: string) {
    const comunicado = await this.prisma.comunicado.findUnique({
      where: { id },
    });

    if (!comunicado) {
      throw new NotFoundException('Comunicado não encontrado');
    }

    if (comunicado.enviadoEm) {
      throw new BadRequestException('Não é possível cancelar um comunicado já enviado');
    }

    if (comunicado.canceladoEm) {
      return comunicado;
    }

    const atualizado = await this.prisma.comunicado.update({
      where: { id },
      data: { canceladoEm: new Date() },
    });

    await this.auditoria.registrar({
      acao: AcaoAuditoria.ADMIN_COMUNICADO_CANCELADO,
      atorId: adminId,
      alvoTipo: 'comunicado',
      alvoId: id,
      detalhes: {
        titulo: comunicado.titulo,
      },
    });

    return atualizado;
  }

  private async dispararEnvio(comunicado: {
    id: string;
    publico: PublicoComunicado;
    titulo: string;
    texto: string;
    link: string | null;
  }) {
    let wherePerfil: any = {};
    if (comunicado.publico === PublicoComunicado.FORNECEDORES) {
      wherePerfil = { perfil: PerfilUsuario.FORNECEDOR };
    } else if (comunicado.publico === PublicoComunicado.ORGANIZADORES) {
      wherePerfil = { perfil: PerfilUsuario.ORGANIZADOR };
    }

    const destinatarios = await this.prisma.usuario.findMany({
      where: {
        ...wherePerfil,
        bloqueadoEm: null,
      },
      select: { id: true },
    });

    for (const dest of destinatarios) {
      await this.notificacoes.notificar({
        usuarioId: dest.id,
        tipo: TipoNotificacao.COMUNICADO,
        titulo: comunicado.titulo,
        mensagem: comunicado.texto,
        link: comunicado.link || '/notificacoes',
      });
    }
  }
}
