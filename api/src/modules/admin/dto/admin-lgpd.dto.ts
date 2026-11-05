import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';
import { StatusPedidoLgpd, TipoPedidoLgpd } from '../../../generated/prisma/client';

export class FiltroLgpdDto {
  @IsOptional()
  @IsEnum(TipoPedidoLgpd, { message: 'Tipo deve ser EXPORTACAO ou EXCLUSAO' })
  tipo?: TipoPedidoLgpd;

  @IsOptional()
  @IsEnum(StatusPedidoLgpd, { message: 'Status deve ser PENDENTE, CONCLUIDO ou CANCELADO' })
  status?: StatusPedidoLgpd;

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
