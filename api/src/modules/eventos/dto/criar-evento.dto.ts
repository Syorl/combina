import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
  Min,
} from 'class-validator';

export class CriarEventoDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 120)
  nome: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  tipoEvento?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(2000)
  descricao?: string;

  @IsOptional()
  @IsBoolean()
  semData?: boolean;

  @IsOptional()
  @IsDateString()
  data?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  horarioInicio?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  horarioFim?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'municipioId deve ser um número inteiro correspondente ao código IBGE.' })
  municipioId?: number;

  @IsOptional()
  @IsUUID('4', { message: 'bairroId deve ser um UUID válido.' })
  bairroId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  bairro?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(255)
  endereco?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  convidadosEstimados?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  orcamentoTotal?: number;

  @IsOptional()
  necessidades?: any;
}
