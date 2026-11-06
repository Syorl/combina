import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class ResponderAvaliacaoItemDto {
  @IsString({ message: 'A resposta deve ser um texto.' })
  @IsNotEmpty({ message: 'A resposta é obrigatória.' })
  @MaxLength(500, { message: 'A resposta deve ter no máximo 500 caracteres.' })
  resposta!: string;
}
