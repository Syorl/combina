import { Injectable } from '@nestjs/common';
import { StatusAprovacaoFornecedor, StatusContratacao } from '../../../generated/prisma/client';
import { PrismaService } from '../../../shared/prisma/prisma.service';

export interface EstatisticasPublicasResposta {
  fornecedoresAprovados: number;
  cidadesAtendidas: number;
  categorias: number;
  eventosRealizados: number;
}

@Injectable()
export class PublicoService {
  private cache: { dado: EstatisticasPublicasResposta; expiraEm: number } | null = null;
  private readonly ttlMs = 10 * 60 * 1000; // 10 minutos

  constructor(private readonly prisma: PrismaService) {}

  async obterEstatisticas(forcarAtualizacao = false): Promise<EstatisticasPublicasResposta> {
    const agora = Date.now();
    if (!forcarAtualizacao && this.cache && this.cache.expiraEm > agora) {
      return this.cache.dado;
    }

    const [fornecedoresAprovados, cidadesAgrupadas, categoriasAgrupadas, eventosRealizados] =
      await Promise.all([
        this.prisma.perfilFornecedor.count({
          where: {
            statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
          },
        }),
        this.prisma.perfilFornecedor.groupBy({
          by: ['cidade', 'uf'],
          where: {
            statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
          },
        }),
        this.prisma.servico.groupBy({
          by: ['categoria'],
          where: {
            perfilFornecedor: {
              statusAprovacao: StatusAprovacaoFornecedor.APROVADO,
            },
          },
        }),
        this.prisma.contratacao.count({
          where: {
            status: StatusContratacao.ATIVA,
          },
        }),
      ]);

    const resultado: EstatisticasPublicasResposta = {
      fornecedoresAprovados,
      cidadesAtendidas: cidadesAgrupadas.length,
      categorias: categoriasAgrupadas.length,
      eventosRealizados,
    };

    this.cache = {
      dado: resultado,
      expiraEm: agora + this.ttlMs,
    };

    return resultado;
  }

  limparCache(): void {
    this.cache = null;
  }
}
