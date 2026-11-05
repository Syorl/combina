import { Type } from 'class-transformer';
import {
  IsDate,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { PublicoComunicado } from '../../../generated/prisma/client';

export class CriarComunicadoDto {
  @IsEnum(PublicoComunicado, {
    message: 'Público deve ser TODOS, FORNECEDORES ou ORGANIZADORES',
  })
  publico: PublicoComunicado;

  @IsString({ message: 'Título deve ser uma string' })
  @IsNotEmpty({ message: 'Título é obrigatório' })
  @Length(3, 120, { message: 'Título deve ter entre 3 e 120 caracteres' })
  titulo: string;

  @IsString({ message: 'Texto deve ser uma string' })
  @IsNotEmpty({ message: 'Texto é obrigatório' })
  @Length(5, 2000, { message: 'Texto deve ter entre 5 e 2000 caracteres' })
  texto: string;

  @IsOptional()
  @IsString({ message: 'Link deve ser uma string' })
  @MaxLength(255, { message: 'Link deve ter no máximo 255 caracteres' })
  link?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate({ message: 'Data de agendamento deve ser uma data válida' })
  agendadoPara?: Date;
}

export class FiltroComunicadosDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  porPagina?: number = 20;
}
