import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class InterpretarFraseDto {
  @IsString({ message: 'O texto deve ser uma cadeia de caracteres.' })
  @IsNotEmpty({ message: 'O texto da frase não pode ser vazio.' })
  @MaxLength(500, { message: 'O texto da frase deve ter no máximo 500 caracteres.' })
  texto!: string;
}
