import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class AtualizarPerfilDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: 'O nome deve ter pelo menos 2 caracteres.' })
  @MaxLength(120, { message: 'O nome não pode exceder 120 caracteres.' })
  nome?: string;

  @IsOptional()
  @IsString()
  @Matches(/^(\+?55\s?)?(\(?\d{2}\)?\s?)?(\d{4,5}-?\d{4})$/, {
    message: 'Telefone inválido para o padrão brasileiro (ex: (11) 98765-4321).',
  })
  telefone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(280, { message: 'A bio não pode exceder 280 caracteres.' })
  bio?: string;
}
