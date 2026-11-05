import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class FiltroQualidadeDto {
  /**
   * Ordenação das métricas de qualidade:
   * - pior_nota: menor nota média primeiro
   * - melhor_nota: maior nota média primeiro
   * - mais_cancelamentos: maior total de cancelamentos do fornecedor
   * - mais_ocorrencias: maior total de ocorrências
   * - mais_inativo: maior número de dias sem atividade
   * - menor_taxa_resposta: menor taxa de resposta a pedidos
   * - alertas (padrão): fornecedores com mais alertas no topo
   */
  @IsOptional()
  @IsString()
  ordem?: string;

  /**
   * Filtro de alertas:
   * - true: qualquer fornecedor com pelo menos 1 alerta
   * - NOTA_BAIXA: nota média abaixo de 3.5
   * - CANCELAMENTOS_ALTOS: 2 ou mais cancelamentos pelo fornecedor
   * - TAXA_RESPOSTA_BAIXA: taxa de resposta < 50%
   * - INATIVO: inativo há 30+ dias
   * - OCORRENCIAS: 2 ou mais ocorrências
   */
  @IsOptional()
  @IsString()
  alerta?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  porPagina?: number = 20;
}
