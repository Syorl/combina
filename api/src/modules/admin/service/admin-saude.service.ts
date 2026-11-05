import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { ErroSistemaItem, ErrosSistemaService } from './erros-sistema.service';

export interface ComponenteSaude {
  status: 'OPERACIONAL' | 'DEGRADADO' | 'DESLIGADO' | 'ERRO';
  detalhes?: Record<string, any>;
}

export interface UltimaExecucaoRotina {
  nomeRotina: string;
  iniciadoEm: Date;
  duracaoMs: number;
  status: 'SUCESSO' | 'FALHA';
  erro?: string | null;
}

export interface SaudeSistemaResposta {
  timestamp: Date;
  statusGeral: 'OPERACIONAL' | 'DEGRADADO' | 'ERRO';
  banco: ComponenteSaude & { latenciaMs: number };
  email: ComponenteSaude & { modo: string };
  push: ComponenteSaude & { configurado: boolean };
  geocodificacao: ComponenteSaude;
  rotinas: UltimaExecucaoRotina[];
  ultimosErros: ErroSistemaItem[];
}

@Injectable()
export class AdminSaudeService {
  private readonly logger = new Logger(AdminSaudeService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly errosService: ErrosSistemaService,
  ) {}

  async obterSaude(): Promise<SaudeSistemaResposta> {
    const inicioBanco = Date.now();
    let statusBanco: 'OPERACIONAL' | 'DEGRADADO' | 'ERRO' = 'OPERACIONAL';
    let latenciaMs = 0;

    try {
      await this.prisma.$queryRawUnsafe('SELECT 1;');
      latenciaMs = Date.now() - inicioBanco;
      if (latenciaMs > 500) {
        statusBanco = 'DEGRADADO';
      }
    } catch (err: any) {
      latenciaMs = Date.now() - inicioBanco;
      statusBanco = 'ERRO';
      this.logger.error(`Erro ao verificar integridade do banco: ${err?.message}`);
    }

    // 2. Email
    const emailModo = process.env.EMAIL_MODO || 'simulado';
    const statusEmail: 'OPERACIONAL' | 'DEGRADADO' | 'ERRO' = 'OPERACIONAL';

    // 3. Push
    const pushConfigurado = Boolean(
      process.env.VAPID_PUBLICA && process.env.VAPID_PRIVADA,
    );
    const statusPush: 'OPERACIONAL' | 'DESLIGADO' = pushConfigurado
      ? 'OPERACIONAL'
      : 'DESLIGADO';

    // 4. Geocodificação
    const geocodificacaoAtiva = process.env.GEOCODIFICACAO_ATIVA !== 'false';
    const statusGeo: 'OPERACIONAL' | 'DESLIGADO' = geocodificacaoAtiva
      ? 'OPERACIONAL'
      : 'DESLIGADO';

    // 5. Rotinas (última execução de cada rotina)
    const execucoesRecentes = await this.prisma.execucaoRotina.findMany({
      orderBy: { iniciadoEm: 'desc' },
      take: 50,
    });

    const rotinasUnicas = new Map<string, UltimaExecucaoRotina>();
    for (const ex of execucoesRecentes) {
      if (!rotinasUnicas.has(ex.nomeRotina)) {
        rotinasUnicas.set(ex.nomeRotina, {
          nomeRotina: ex.nomeRotina,
          iniciadoEm: ex.iniciadoEm,
          duracaoMs: ex.duracaoMs,
          status: ex.status,
          erro: ex.erro,
        });
      }
    }

    // 6. Últimos erros
    const ultimosErros = this.errosService.obterUltimosErros();

    const statusGeral =
      statusBanco === 'ERRO'
        ? 'ERRO'
        : statusBanco === 'DEGRADADO'
        ? 'DEGRADADO'
        : 'OPERACIONAL';

    return {
      timestamp: new Date(),
      statusGeral,
      banco: {
        status: statusBanco,
        latenciaMs,
      },
      email: {
        status: statusEmail,
        modo: emailModo,
      },
      push: {
        status: statusPush,
        configurado: pushConfigurado,
      },
      geocodificacao: {
        status: statusGeo,
        detalhes: { ativa: geocodificacaoAtiva },
      },
      rotinas: Array.from(rotinasUnicas.values()),
      ultimosErros,
    };
  }
}
