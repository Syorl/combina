import { Transform, Type } from 'class-transformer';
import { IsEnum, IsISO8601, IsInt, IsNumber, IsOptional, IsPositive, IsString, IsUUID, Length, MaxLength } from 'class-validator';
import { CategoriaServico } from '../../../generated/prisma/client';
import { PaginacaoDto } from '../../../shared/dto/paginacao.dto';

export class FiltroMarketplaceDto extends PaginacaoDto {
  @IsOptional()
  @IsEnum(CategoriaServico)
  categoria?: CategoriaServico;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Length(2, 2)
  uf?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(100)
  cidade?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(120)
  busca?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'municipioId deve ser um número inteiro correspondente ao código IBGE.' })
  municipioId?: number;

  @IsOptional()
  @IsUUID('4', { message: 'bairroId deve ser um UUID válido.' })
  bairroId?: string;

  @IsOptional()
  @IsISO8601({}, { message: 'data deve estar no formato ISO8601 (YYYY-MM-DD)' })
  data?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'precoMax deve ser um número' })
  @IsPositive({ message: 'precoMax deve ser maior que zero' })
  precoMax?: number;
}
