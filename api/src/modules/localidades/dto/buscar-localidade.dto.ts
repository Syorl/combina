import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class BuscarLocalidadeDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'O parâmetro de busca deve ser um texto.' })
  @Length(3, 100, { message: 'A busca deve ter entre 3 e 100 caracteres.' })
  busca: string;
}
