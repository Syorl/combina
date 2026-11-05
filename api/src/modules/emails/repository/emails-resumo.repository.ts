import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import type { EmailResumoConversa } from '../../../generated/prisma/client';

@Injectable()
export class EmailsResumoRepository {
  constructor(private readonly prisma: PrismaService) {}

  async buscar(solicitacaoId: string, usuarioId: string): Promise<EmailResumoConversa | null> {
    return this.prisma.emailResumoConversa.findUnique({
      where: {
        solicitacaoId_usuarioId: {
          solicitacaoId,
          usuarioId,
        },
      },
    });
  }

  async salvarEnvio(solicitacaoId: string, usuarioId: string, dataEnvio = new Date()): Promise<EmailResumoConversa> {
    return this.prisma.emailResumoConversa.upsert({
      where: {
        solicitacaoId_usuarioId: {
          solicitacaoId,
          usuarioId,
        },
      },
      update: {
        ultimoEnvioEm: dataEnvio,
      },
      create: {
        solicitacaoId,
        usuarioId,
        ultimoEnvioEm: dataEnvio,
      },
    });
  }
}
