import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CriarOfertaAgoraDto {
  @IsString({ message: 'O título deve ser um texto.' })
  @IsNotEmpty({ message: 'O título da oferta é obrigatório.' })
  @MinLength(3, { message: 'O título deve ter pelo menos 3 caracteres.' })
  @MaxLength(60, { message: 'O título deve ter no máximo 60 caracteres.' })
  titulo!: string;

  @IsString({ message: 'A descrição deve ser um texto.' })
  @IsNotEmpty({ message: 'A descrição da oferta é obrigatória.' })
  @MinLength(3, { message: 'A descrição deve ter pelo menos 3 caracteres.' })
  @MaxLength(200, { message: 'A descrição deve ter no máximo 200 caracteres.' })
  descricao!: string;

  @IsOptional()
  @IsUUID('all', { message: 'O identificador do item deve ser um UUID válido.' })
  itemAgoraId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'O preço promocional deve ser um número.' })
  @Min(0, { message: 'O preço promocional não pode ser negativo.' })
  precoPromocional?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'O desconto percentual deve ser um número inteiro.' })
  @Min(1, { message: 'O desconto percentual deve ser pelo menos 1%.' })
  @Max(100, { message: 'O desconto percentual deve ser no máximo 100%.' })
  descontoPercentual?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'O mínimo de pessoas deve ser um número inteiro.' })
  @Min(1, { message: 'O mínimo de pessoas deve ser pelo menos 1.' })
  minimoPessoas?: number;

  @Type(() => Number)
  @IsInt({ message: 'A duração em minutos deve ser um número inteiro.' })
  @Min(15, { message: 'A oferta deve ser válida por pelo menos 15 minutos.' })
  @Max(240, { message: 'A oferta pode durar no máximo 4 horas (240 minutos).' })
  duracaoMinutos!: number;
}
