import { IsIn, IsOptional } from 'class-validator';

export class ExportarAgoraFiltroDto {
  @IsOptional()
  @IsIn(['pedidos', 'metricas'], { message: 'O tipo deve ser pedidos ou metricas.' })
  tipo?: 'pedidos' | 'metricas';
}
