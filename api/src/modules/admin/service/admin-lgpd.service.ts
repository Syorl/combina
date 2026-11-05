import { Injectable } from '@nestjs/common';
import { StatusPedidoLgpd, TipoPedidoLgpd } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { FiltroLgpdDto } from '../dto/admin-lgpd.dto';

export interface PedidoLgpdItem {
  id: string;
  usuarioId: string;
  usuario: {
    id: string;
    nome: string;
    email: string;
    perfil: string;
  };
  tipo: TipoPedidoLgpd;
  status: StatusPedidoLgpd;
  prazoAtendimento: Date;
  diasRestantes: number;
  concluidoEm: Date | null;
  criadoEm: Date;
}

@Injectable()
export class AdminLgpdService {
  constructor(private readonly prisma: PrismaService) {}

  async registrarPedido(
    usuarioId: string,
    tipo: TipoPedidoLgpd,
    status: StatusPedidoLgpd = StatusPedidoLgpd.CONCLUIDO,
    detalhes?: Record<string, any>,
  ) {
    const agora = new Date();
    const prazo = new Date(agora.getTime() + 15 * 24 * 60 * 60 * 1000); // 15 dias de prazo pela LGPD

    return this.prisma.pedidoLgpd.create({
      data: {
        usuarioId,
        tipo,
        status,
        prazoAtendimento: prazo,
        concluidoEm: status === StatusPedidoLgpd.CONCLUIDO ? agora : null,
        detalhes: detalhes ? (detalhes as any) : undefined,
      },
    });
  }

  async listar(filtro: FiltroLgpdDto) {
    const pagina = filtro.pagina || 1;
    const porPagina = filtro.porPagina || 20;
    const skip = (pagina - 1) * porPagina;

    const where: any = {};
    if (filtro.tipo) where.tipo = filtro.tipo;
    if (filtro.status) where.status = filtro.status;

    const [total, registros] = await Promise.all([
      this.prisma.pedidoLgpd.count({ where }),
      this.prisma.pedidoLgpd.findMany({
        where,
        include: {
          usuario: {
            select: {
              id: true,
              nome: true,
              email: true,
              perfil: true,
            },
          },
        },
        orderBy: { criadoEm: 'desc' },
        skip,
        take: porPagina,
      }),
    ]);

    const agora = Date.now();
    const dados: PedidoLgpdItem[] = registros.map((reg) => {
      const diffMs = reg.prazoAtendimento.getTime() - agora;
      const diasRestantes = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

      return {
        id: reg.id,
        usuarioId: reg.usuarioId,
        usuario: reg.usuario,
        tipo: reg.tipo,
        status: reg.status,
        prazoAtendimento: reg.prazoAtendimento,
        diasRestantes,
        concluidoEm: reg.concluidoEm,
        criadoEm: reg.criadoEm,
      };
    });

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
}
