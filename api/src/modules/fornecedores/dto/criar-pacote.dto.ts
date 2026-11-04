import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CriarPacoteDto {
  @IsString({ message: 'Nome deve ser texto' })
  @IsNotEmpty({ message: 'Nome é obrigatório' })
  @MaxLength(100, { message: 'Nome deve ter no máximo 100 caracteres' })
  nome!: string;

  @IsString({ message: 'Descrição deve ser texto' })
  @IsNotEmpty({ message: 'Descrição é obrigatória' })
  descricao!: string;

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'Preço deve ser um número válido com até 2 casas decimais' })
  @IsPositive({ message: 'Preço a partir de deve ser maior que zero' })
  precoAPartirDe!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'convidadosMin deve ser um número inteiro' })
  @Min(0, { message: 'convidadosMin não pode ser negativo' })
  convidadosMin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'convidadosMax deve ser um número inteiro' })
  @Min(1, { message: 'convidadosMax deve ser no mínimo 1' })
  convidadosMax?: number;

  @IsOptional()
  @IsArray({ message: 'itensInclusos deve ser uma lista' })
  @IsString({ each: true, message: 'Cada item incluso deve ser uma string' })
  itensInclusos?: string[];

  @IsOptional()
  @IsBoolean({ message: 'ativo deve ser booleano' })
  ativo?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'ordem deve ser um número inteiro' })
  ordem?: number;
}
