import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class SalvarRascunhoEventoDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(120)
  nome?: string;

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
  @IsInt()
  municipioId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  cidade?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2)
  uf?: string;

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

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  etapaAtual?: number;
}
