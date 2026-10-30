import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';

export class CriarAvaliacaoDto {
  @Type(() => Number)
  @IsInt({ message: 'A nota deve ser um número inteiro' })
  @Min(1, { message: 'A nota deve ser no mínimo 1' })
  @Max(5, { message: 'A nota deve ser no máximo 5' })
  nota!: number;

  @IsOptional()
  @IsString({ message: 'O comentário deve ser uma string' })
  @Length(1, 1000, { message: 'O comentário deve ter no máximo 1000 caracteres' })
  comentario?: string;
}
