import { Transform } from 'class-transformer';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class BuscarDto {
  /** Termo de busca; curingas do LIKE (% _ \) e espaços repetidos ou nas pontas são removidos antes de validar o tamanho. */
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.replace(/[%_\\]/g, ' ').replace(/\s+/g, ' ').trim() : value))
  @IsString({ message: 'q deve ser um texto.' })
  @MinLength(2, { message: 'q deve ter ao menos 2 caracteres.' })
  @MaxLength(60, { message: 'q deve ter no máximo 60 caracteres.' })
  q!: string;
}
