import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class AtualizarDisponibilidadeDto {
  @IsBoolean()
  aberto!: boolean;

  @IsOptional()
  @IsDateString()
  abertoAte?: string | null;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  raioKm!: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  capacidadePedidosSimultaneos!: number;

  @IsBoolean()
  entrega!: boolean;

  @IsBoolean()
  retirada!: boolean;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  taxaEntrega!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  pedidoMinimo?: number | null;
}
