import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class CriarRespostaRapidaDto {
  @IsString({ message: 'O título deve ser um texto.' })
  @IsNotEmpty({ message: 'O título é obrigatório.' })
  @MinLength(1, { message: 'O título deve ter pelo menos 1 caractere.' })
  @MaxLength(40, { message: 'O título deve ter no máximo 40 caracteres.' })
  titulo: string;

  @IsString({ message: 'O texto deve ser um texto.' })
  @IsNotEmpty({ message: 'O texto é obrigatório.' })
  @MinLength(1, { message: 'O texto deve ter pelo menos 1 caractere.' })
  @MaxLength(1000, { message: 'O texto deve ter no máximo 1000 caracteres.' })
  texto: string;
}
