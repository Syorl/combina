import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class AtualizarRespostaRapidaDto {
  @IsOptional()
  @IsString({ message: 'O título deve ser um texto.' })
  @MinLength(1, { message: 'O título deve ter pelo menos 1 caractere.' })
  @MaxLength(40, { message: 'O título deve ter no máximo 40 caracteres.' })
  titulo?: string;

  @IsOptional()
  @IsString({ message: 'O texto deve ser um texto.' })
  @MinLength(1, { message: 'O texto deve ter pelo menos 1 caractere.' })
  @MaxLength(1000, { message: 'O texto deve ter no máximo 1000 caracteres.' })
  texto?: string;
}
