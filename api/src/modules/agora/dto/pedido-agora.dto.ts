import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';
import { ModoPedidoAgora, StatusPedidoAgora } from '../../../generated/prisma/client';

export class ItemPedidoEntradaDto {
  @IsUUID()
  itemId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantidade!: number;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  observacao?: string;
}

export class CriarPedidoAgoraDto {
  @IsUUID()
  perfilFornecedorId!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ItemPedidoEntradaDto)
  itens!: ItemPedidoEntradaDto[];

  @IsEnum(ModoPedidoAgora)
  modo!: ModoPedidoAgora;

  @IsOptional()
  @IsUUID()
  bairroId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  endereco?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  horario?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pessoas?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  observacao?: string;

  /** Cupom do carrinho. O desconto é calculado no servidor; o front só manda o código. */
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @Matches(/^[A-Z0-9]{4,16}$/, { message: 'Cupom inválido ou expirado.' })
  codigoCupom?: string;
}

export class RecusarPedidoAgoraDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  motivo!: string;
}

export class CancelarPedidoAgoraDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  motivo?: string;
}

export class FiltroPedidosAgoraDto {
  @IsOptional()
  @IsEnum(StatusPedidoAgora)
  status?: StatusPedidoAgora;
}
