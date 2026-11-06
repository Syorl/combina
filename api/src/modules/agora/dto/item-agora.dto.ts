import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CategoriaAgora, TipoItemAgora } from '../../../generated/prisma/client';

export class CriarItemAgoraDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nome!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  descricao?: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  preco!: number;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  unidade?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  fotoUrl?: string;

  @IsEnum(CategoriaAgora)
  categoria!: CategoriaAgora;

  @IsOptional()
  @IsEnum(TipoItemAgora)
  tipo?: TipoItemAgora;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tempoPreparoMin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  estoqueDia?: number | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  horarios?: string[];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  vagasPorHorario?: number | null;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;
}

export class AtualizarItemAgoraDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  nome?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  descricao?: string | null;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  preco?: number;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  unidade?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  fotoUrl?: string | null;

  @IsOptional()
  @IsEnum(CategoriaAgora)
  categoria?: CategoriaAgora;

  @IsOptional()
  @IsEnum(TipoItemAgora)
  tipo?: TipoItemAgora;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  tempoPreparoMin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  estoqueDia?: number | null;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  horarios?: string[];

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  vagasPorHorario?: number | null;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;
}
