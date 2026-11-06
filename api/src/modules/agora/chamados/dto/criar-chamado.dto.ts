import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayNotEmpty,
  IsArray,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { CategoriaAgora } from '../../../../generated/prisma/client';

export class CriarChamadoDto {
  @IsString({ message: 'A descrição/texto do chamado deve ser uma string.' })
  @IsNotEmpty({ message: 'A descrição do chamado é obrigatória.' })
  @MinLength(3, { message: 'A descrição deve ter no mínimo 3 caracteres.' })
  @MaxLength(2000, { message: 'A descrição deve ter no máximo 2000 caracteres.' })
  texto!: string;

  @IsArray({ message: 'Categorias deve ser uma lista.' })
  @ArrayNotEmpty({ message: 'Selecione pelo menos uma categoria.' })
  @IsEnum(CategoriaAgora, { each: true, message: 'Categoria inválida.' })
  categorias!: CategoriaAgora[];

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'O número de pessoas deve ser um número inteiro.' })
  @Min(1, { message: 'O número de pessoas deve ser no mínimo 1.' })
  numeroPessoas?: number;

  @IsOptional()
  @IsString({ message: 'O horário desejado deve ser uma string.' })
  @MaxLength(50, { message: 'O horário desejado deve ter no máximo 50 caracteres.' })
  horarioDesejado?: string;

  @IsOptional()
  @IsUUID('all', { message: 'ID do bairro inválido.' })
  bairroId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Código do município inválido.' })
  municipioId?: number;

  @IsOptional()
  @IsString({ message: 'Endereço deve ser uma string.' })
  @MaxLength(255, { message: 'O endereço deve ter no máximo 255 caracteres.' })
  endereco?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'O orçamento máximo deve ser numérico.' })
  @IsPositive({ message: 'O orçamento máximo deve ser maior que zero.' })
  orcamentoMaximo?: number;

  @IsArray({ message: 'A lista de fornecedores deve ser uma lista.' })
  @ArrayMinSize(2, { message: 'Selecione no mínimo 2 fornecedores para o chamado aberto.' })
  @ArrayMaxSize(8, { message: 'Selecione no máximo 8 fornecedores para o chamado aberto.' })
  @IsUUID('all', { each: true, message: 'ID de fornecedor inválido.' })
  fornecedorIds!: string[];
}
