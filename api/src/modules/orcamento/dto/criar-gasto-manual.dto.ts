import { Transform, Type } from 'class-transformer';
import { IsDateString, IsEnum, IsNumber, IsString, Length, Min } from 'class-validator';
import { CategoriaServico } from '../../../generated/prisma/client';

export class CriarGastoManualDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 200)
  descricao: string;

  @IsEnum(CategoriaServico)
  categoria: CategoriaServico;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  valor: number;

  @IsDateString()
  data: string;
}
