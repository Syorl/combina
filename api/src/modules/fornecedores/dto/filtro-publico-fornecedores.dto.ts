import { Transform, Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator';
import { CategoriaServico } from '../../../generated/prisma/client';
import { PaginacaoDto } from '../../../shared/dto/paginacao.dto';

export class FiltroPublicoFornecedoresDto extends PaginacaoDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'municipioId deve ser um número inteiro correspondente ao código IBGE.' })
  municipioId?: number;

  @IsOptional()
  @IsEnum(CategoriaServico, { message: 'categoria deve ser uma CategoriaServico válida.' })
  categoria?: CategoriaServico;

  @IsOptional()
  @IsUUID('4', { message: 'bairroId deve ser um UUID válido.' })
  bairroId?: string;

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
}
