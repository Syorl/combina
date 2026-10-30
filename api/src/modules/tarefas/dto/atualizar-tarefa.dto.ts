import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  MaxLength,
} from 'class-validator';
import { StatusTarefa } from '../../../generated/prisma/client';

export class AtualizarTarefaDto {
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 120)
  titulo?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(2000)
  descricao?: string;

  @IsOptional()
  @IsDateString()
  prazo?: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(120)
  responsavel?: string;

  /** Dono ou membro ativo do evento; `null` limpa (só na atualização). */
  @IsOptional()
  @IsUUID('4')
  responsavelId?: string | null;

  @IsOptional()
  @IsEnum(StatusTarefa)
  status?: StatusTarefa;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  ordem?: number;
}
