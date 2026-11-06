import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CriarGrupoDto {
  @IsString({ message: 'O título deve ser um texto.' })
  @IsNotEmpty({ message: 'O título do grupo é obrigatório.' })
  @MinLength(2, { message: 'O título deve ter no mínimo 2 caracteres.' })
  @MaxLength(120, { message: 'O título deve ter no máximo 120 caracteres.' })
  titulo!: string;

  @IsOptional()
  @IsUUID('all', { message: 'ID do pedido inválido.' })
  pedidoId?: string;

  @IsOptional()
  @IsUUID('all', { message: 'ID do chamado inválido.' })
  chamadoId?: string;

  @IsOptional()
  @IsArray({ message: 'Opções deve ser uma lista.' })
  @ArrayMinSize(2, { message: 'Selecione no mínimo 2 opções para votação.' })
  @ArrayMaxSize(4, { message: 'Selecione no máximo 4 opções para votação.' })
  @IsUUID('all', { each: true, message: 'ID de opção inválido.' })
  opcoes?: string[];

  @Type(() => Number)
  @IsInt({ message: 'O prazo de votação deve ser um número inteiro de minutos.' })
  @Min(5, { message: 'O prazo de votação deve ser de no mínimo 5 minutos.' })
  @Max(60, { message: 'O prazo de votação deve ser de no máximo 60 minutos.' })
  prazoVotacaoMin!: number;

  @IsOptional()
  @IsBoolean({ message: 'Empresa deve ser um booleano.' })
  empresa?: boolean;

  @IsOptional()
  @IsString({ message: 'O nome da empresa deve ser um texto.' })
  @MaxLength(120, { message: 'O nome da empresa deve ter no máximo 120 caracteres.' })
  nomeEmpresa?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'O limite por pessoa deve ser numérico.' })
  @IsPositive({ message: 'O limite por pessoa deve ser maior que zero.' })
  limitePorPessoa?: number;
}
