import {
  ArrayNotEmpty,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class ItemAvaliacaoInputDto {
  @IsUUID('all', { message: 'ID do alvo (item, serviço ou pacote) inválido.' })
  @IsNotEmpty({ message: 'O ID do alvo é obrigatório.' })
  alvoId!: string;

  @Type(() => Number)
  @IsInt({ message: 'A nota deve ser um número inteiro.' })
  @Min(1, { message: 'A nota mínima é 1 estrela.' })
  @Max(5, { message: 'A nota máxima é 5 estrelas.' })
  nota!: number;

  @IsOptional()
  @IsString({ message: 'O comentário deve ser um texto.' })
  @MaxLength(280, { message: 'O comentário deve ter no máximo 280 caracteres.' })
  comentario?: string;
}

export class AvaliarItensDto {
  @IsArray({ message: 'Itens deve ser uma lista.' })
  @ArrayNotEmpty({ message: 'Envie ao menos um item para avaliar.' })
  @ValidateNested({ each: true })
  @Type(() => ItemAvaliacaoInputDto)
  itens!: ItemAvaliacaoInputDto[];
}
