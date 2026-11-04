import { Transform, Type } from 'class-transformer';
import { IsInt, IsString, Length } from 'class-validator';

export class CriarBairroDto {
  @Type(() => Number)
  @IsInt({ message: 'municipioId deve ser um número inteiro correspondente ao código IBGE.' })
  municipioId!: number;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'nome deve ser uma string.' })
  @Length(2, 120, { message: 'nome deve ter entre 2 e 120 caracteres.' })
  nome!: string;
}
