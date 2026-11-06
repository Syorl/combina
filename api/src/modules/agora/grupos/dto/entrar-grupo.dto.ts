import { IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class EntrarGrupoDto {
  @IsString({ message: 'O apelido deve ser uma string.' })
  @IsNotEmpty({ message: 'O apelido é obrigatório.' })
  @MinLength(2, { message: 'O apelido deve ter no mínimo 2 caracteres.' })
  @MaxLength(40, { message: 'O apelido deve ter no máximo 40 caracteres.' })
  apelido!: string;
}
