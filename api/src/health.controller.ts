import { Controller, Get } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { PrismaService } from './shared/prisma/prisma.service';

@Controller(['health', 'saude'])
@SkipThrottle()
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  /** Confere a API e o banco (smoke test, diagnóstico). */
  @Get()
  async verificar(): Promise<{ status: string }> {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'ok' };
  }
}

/**
 * Só confirma que a API está de pé, sem tocar no banco. É o alvo do health check do Render e do
 * ping do UptimeRobot: assim a API fica acordada 24/7, mas o Neon pode suspender quando ninguém usa
 * e não gasta as horas de compute do plano grátis.
 */
@Controller('vivo')
@SkipThrottle()
export class VivoController {
  @Get()
  vivo(): { status: string } {
    return { status: 'ok' };
  }
}
