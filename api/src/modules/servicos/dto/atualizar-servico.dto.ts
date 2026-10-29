import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsNumber, IsOptional, IsString, Length, MaxLength, Min } from 'class-validator';
import { CategoriaServico } from '../../../generated/prisma/client';

export class AtualizarServicoDto {
  @IsOptional()
  @IsEnum(CategoriaServico)
  categoria?: CategoriaServico;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 120)
  titulo?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(3000)
  descricao?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  precoBase?: number;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;
}
