import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, MaxLength } from 'class-validator';

export class BuscarBairrosDto {
  @Type(() => Number)
  @IsInt({ message: 'municipioId deve ser um número inteiro correspondente ao código IBGE.' })
  municipioId!: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  busca?: string;
}
