import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CriarAvaliacaoDto {
  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'A nota deve ser um número' })
  @Min(1, { message: 'A nota deve ser no mínimo 1' })
  @Max(5, { message: 'A nota deve ser no máximo 5' })
  nota?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Qualidade deve ser um número inteiro' })
  @Min(1, { message: 'Qualidade deve ser no mínimo 1' })
  @Max(5, { message: 'Qualidade deve ser no máximo 5' })
  qualidade?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Pontualidade deve ser um número inteiro' })
  @Min(1, { message: 'Pontualidade deve ser no mínimo 1' })
  @Max(5, { message: 'Pontualidade deve ser no máximo 5' })
  pontualidade?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Comunicação deve ser um número inteiro' })
  @Min(1, { message: 'Comunicação deve ser no mínimo 1' })
  @Max(5, { message: 'Comunicação deve ser no máximo 5' })
  comunicacao?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Cumpriu a proposta deve ser um número inteiro' })
  @Min(1, { message: 'Cumpriu a proposta deve ser no mínimo 1' })
  @Max(5, { message: 'Cumpriu a proposta deve ser no máximo 5' })
  cumpriuProposta?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Custo-benefício deve ser um número inteiro' })
  @Min(1, { message: 'Custo-benefício deve ser no mínimo 1' })
  @Max(5, { message: 'Custo-benefício deve ser no máximo 5' })
  custoBeneficio?: number;

  @IsOptional()
  @IsArray({ message: 'Etiquetas deve ser uma lista' })
  @ArrayMaxSize(3, { message: 'Selecione no máximo 3 etiquetas' })
  @IsString({ each: true, message: 'Cada etiqueta deve ser uma string' })
  @IsNotEmpty({ each: true, message: 'Etiqueta não pode ser vazia' })
  @MaxLength(40, { each: true, message: 'Cada etiqueta deve ter no máximo 40 caracteres' })
  etiquetas?: string[];

  @IsOptional()
  @IsString({ message: 'O comentário deve ser uma string' })
  @Length(1, 1000, { message: 'O comentário deve ter no máximo 1000 caracteres' })
  comentario?: string;
}
