import { IsNotEmpty, IsString, Length } from 'class-validator';

export class ResponderOcorrenciaDto {
  @IsNotEmpty({ message: 'A resposta é obrigatória' })
  @IsString({ message: 'A resposta deve ser um texto' })
  @Length(5, 1000, { message: 'A resposta deve ter entre 5 e 1000 caracteres' })
  resposta: string;
}
