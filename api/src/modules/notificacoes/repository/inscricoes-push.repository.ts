import { Injectable } from '@nestjs/common';
import type { InscricaoPush } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export interface SalvarInscricaoPushInput {
  usuarioId: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent?: string | null;
}

@Injectable()
export class InscricoesPushRepository {
  constructor(private readonly prisma: PrismaService) {}

  async salvar(dados: SalvarInscricaoPushInput): Promise<InscricaoPush> {
    return this.prisma.inscricaoPush.upsert({
      where: { endpoint: dados.endpoint },
      create: {
        usuarioId: dados.usuarioId,
        endpoint: dados.endpoint,
        p256dh: dados.p256dh,
        auth: dados.auth,
        userAgent: dados.userAgent ?? null,
      },
      update: {
        usuarioId: dados.usuarioId,
        p256dh: dados.p256dh,
        auth: dados.auth,
        userAgent: dados.userAgent ?? null,
      },
    });
  }

  async buscarPorEndpoint(endpoint: string): Promise<InscricaoPush | null> {
    return this.prisma.inscricaoPush.findUnique({
      where: { endpoint },
    });
  }

  async listarPorUsuario(usuarioId: string): Promise<InscricaoPush[]> {
    return this.prisma.inscricaoPush.findMany({
      where: { usuarioId },
    });
  }

  async removerPorEndpoint(endpoint: string, usuarioId?: string): Promise<number> {
    const res = await this.prisma.inscricaoPush.deleteMany({
      where: {
        endpoint,
        ...(usuarioId ? { usuarioId } : {}),
      },
    });
    return res.count;
  }

  async removerPorUsuario(usuarioId: string): Promise<number> {
    const res = await this.prisma.inscricaoPush.deleteMany({
      where: { usuarioId },
    });
    return res.count;
  }
}
