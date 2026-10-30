import { IsNotEmpty, IsString, Length } from 'class-validator';

export class ResponderAvaliacaoDto {
  @IsString({ message: 'A resposta deve ser um texto' })
  @IsNotEmpty({ message: 'A resposta não pode ser vazia' })
  @Length(1, 1000, { message: 'A resposta deve ter no máximo 1000 caracteres' })
  resposta!: string;
}
