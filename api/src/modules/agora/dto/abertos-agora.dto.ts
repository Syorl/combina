import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CategoriaAgora, ModoPedidoAgora } from '../../../generated/prisma/client';

export class ConsultaAbertosAgoraDto {
  @IsOptional()
  @IsUUID()
  bairroId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  municipioId?: number;

  @IsOptional()
  @IsEnum(CategoriaAgora)
  categoria?: CategoriaAgora;

  @IsOptional()
  @IsEnum(ModoPedidoAgora)
  modo?: ModoPedidoAgora;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  busca?: string;
}
