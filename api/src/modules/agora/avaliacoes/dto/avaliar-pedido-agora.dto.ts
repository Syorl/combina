import {
  ArrayMaxSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import { EtiquetaAvaliacaoAgora } from '../../../../generated/prisma/client';

export class AvaliarPedidoAgoraDto {
  @IsNotEmpty({ message: 'A nota é obrigatória.' })
  @Type(() => Number)
  @IsInt({ message: 'A nota deve ser um número inteiro.' })
  @Min(1, { message: 'A nota mínima é 1 estrela.' })
  @Max(5, { message: 'A nota máxima é 5 estrelas.' })
  nota!: number;

  @IsArray({ message: 'Etiquetas deve ser uma lista.' })
  @ArrayMaxSize(3, { message: 'Selecione no máximo 3 etiquetas.' })
  @IsEnum(EtiquetaAvaliacaoAgora, {
    each: true,
    message: 'Etiqueta inválida.',
  })
  etiquetas!: EtiquetaAvaliacaoAgora[];

  @IsOptional()
  @IsString({ message: 'O comentário deve ser um texto.' })
  @MaxLength(280, { message: 'O comentário deve ter no máximo 280 caracteres.' })
  comentario?: string;
}
