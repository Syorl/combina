import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { AcaoAuditoria, Prisma } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';
import { AuditoriaService } from '../../auditoria/service/auditoria.service';
import { AtualizarConfiguracoesDto } from '../dto/admin-configuracoes.dto';

export interface ConfiguracoesPlataformaValores {
  percentualSinalPadrao: number;
  prazoPreReservaHoras: number;
  diasVencimentoSaldo: number;
  diasLiberacaoRepasse: number;
  diasJanelaOcorrencia: number;
  valorCreditoIndicacao: number;
  limiteModoApresentacao: number;
}

export const CONFIGURACOES_PADRAO: ConfiguracoesPlataformaValores = {
  percentualSinalPadrao: 40,
  prazoPreReservaHoras: 48,
  diasVencimentoSaldo: 7,
  diasLiberacaoRepasse: 2,
  diasJanelaOcorrencia: 3,
  valorCreditoIndicacao: 50,
  limiteModoApresentacao: 2000,
};

@Injectable()
export class ConfiguracoesPlataformaService {
  private readonly logger = new Logger(ConfiguracoesPlataformaService.name);
  private cache: { dados: ConfiguracoesPlataformaValores; expiraEm: number } | null = null;
  private readonly ttlMs = 30 * 1000; // 30 segundos de cache

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditoria: AuditoriaService,
  ) {}

  async obterConfiguracoes(forcarAtualizacao = false): Promise<ConfiguracoesPlataformaValores> {
    const agora = Date.now();
    if (!forcarAtualizacao && this.cache && this.cache.expiraEm > agora) {
      return this.cache.dados;
    }

    try {
      const registros = await this.prisma.configuracaoPlataforma.findMany();
      const resultado: ConfiguracoesPlataformaValores = { ...CONFIGURACOES_PADRAO };

      for (const reg of registros) {
        if (reg.chave in resultado && reg.valor !== null && reg.valor !== undefined) {
          (resultado as any)[reg.chave] = reg.valor;
        }
      }

      this.cache = {
        dados: resultado,
        expiraEm: agora + this.ttlMs,
      };

      return resultado;
    } catch (err: any) {
      this.logger.warn(`Falha ao ler configuracoes_plataforma, usando padrões: ${err?.message}`);
      return { ...CONFIGURACOES_PADRAO };
    }
  }

  async atualizarConfiguracoes(
    dto: AtualizarConfiguracoesDto,
    adminId?: string,
    ip?: string,
  ): Promise<ConfiguracoesPlataformaValores> {
    if (dto.percentualSinalPadrao !== undefined && (dto.percentualSinalPadrao < 30 || dto.percentualSinalPadrao > 50)) {
      throw new BadRequestException('Percentual de sinal deve estar entre 30% e 50%');
    }
    if (dto.prazoPreReservaHoras !== undefined && (dto.prazoPreReservaHoras < 12 || dto.prazoPreReservaHoras > 168)) {
      throw new BadRequestException('Prazo de pré-reserva deve estar entre 12h e 168h');
    }
    if (dto.diasVencimentoSaldo !== undefined && (dto.diasVencimentoSaldo < 1 || dto.diasVencimentoSaldo > 30)) {
      throw new BadRequestException('Vencimento do saldo deve estar entre 1 e 30 dias');
    }
    if (dto.diasLiberacaoRepasse !== undefined && (dto.diasLiberacaoRepasse < 1 || dto.diasLiberacaoRepasse > 10)) {
      throw new BadRequestException('Prazo de repasse deve estar entre 1 e 10 dias úteis');
    }
    if (dto.diasJanelaOcorrencia !== undefined && (dto.diasJanelaOcorrencia < 1 || dto.diasJanelaOcorrencia > 15)) {
      throw new BadRequestException('Janela de ocorrência deve estar entre 1 e 15 dias');
    }
    if (dto.valorCreditoIndicacao !== undefined && (dto.valorCreditoIndicacao < 10 || dto.valorCreditoIndicacao > 500)) {
      throw new BadRequestException('Valor do crédito de indicação deve estar entre R$ 10 e R$ 500');
    }
    if (dto.limiteModoApresentacao !== undefined && (dto.limiteModoApresentacao < 100 || dto.limiteModoApresentacao > 5000)) {
      throw new BadRequestException('Limite do modo apresentação deve estar entre 100 e 5000');
    }

    const anterior = await this.obterConfiguracoes(true);

    const operacoes = Object.entries(dto)
      .filter(([_, valor]) => valor !== undefined && valor !== null)
      .map(([chave, valor]) => {
        return this.prisma.configuracaoPlataforma.upsert({
          where: { chave },
          update: {
            valor: valor as any,
            atualizadoPor: adminId || null,
            atualizadoEm: new Date(),
          },
          create: {
            chave,
            valor: valor as any,
            atualizadoPor: adminId || null,
          },
        });
      });

    await this.prisma.$transaction(operacoes);
    this.cache = null;

    const novo = await this.obterConfiguracoes(true);

    await this.auditoria.registrar({
      acao: AcaoAuditoria.ADMIN_CONFIGURACAO_ALTERADA,
      atorId: adminId,
      alvoTipo: 'configuracao',
      detalhes: {
        alteracoes: dto,
        anterior,
        novo,
      },
    });

    return novo;
  }

  async obterPercentualSinalPadrao(): Promise<number> {
    const configs = await this.obterConfiguracoes();
    return configs.percentualSinalPadrao;
  }

  async obterValorCreditoIndicacao(): Promise<number> {
    const configs = await this.obterConfiguracoes();
    return configs.valorCreditoIndicacao;
  }

  async obterDiasVencimentoSaldo(): Promise<number> {
    const configs = await this.obterConfiguracoes();
    return configs.diasVencimentoSaldo;
  }

  async obterDiasLiberacaoRepasse(): Promise<number> {
    const configs = await this.obterConfiguracoes();
    return configs.diasLiberacaoRepasse;
  }

  async obterPrazoPreReservaHoras(): Promise<number> {
    const configs = await this.obterConfiguracoes();
    return configs.prazoPreReservaHoras;
  }

  limparCache(): void {
    this.cache = null;
  }
}
