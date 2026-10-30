import { Type } from 'class-transformer';
import { IsArray, IsEnum, IsNumber, IsOptional, Min, ValidateNested } from 'class-validator';
import { CategoriaServico } from '../../../generated/prisma/client';

export class OrcamentoCategoriaItemDto {
  @IsEnum(CategoriaServico)
  categoria: CategoriaServico;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  teto: number;
}

export class DefinirOrcamentoDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  teto: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OrcamentoCategoriaItemDto)
  categorias?: OrcamentoCategoriaItemDto[];
}
