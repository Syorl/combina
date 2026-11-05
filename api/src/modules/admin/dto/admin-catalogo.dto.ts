import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDate,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { CategoriaServico } from '../../../generated/prisma/client';

export class ItemAtualizarCategoriaDto {
  @IsEnum(CategoriaServico, { message: 'Categoria de serviço inválida' })
  categoria: CategoriaServico;

  @IsBoolean({ message: 'Ativa deve ser um booleano' })
  ativa: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  ordem?: number;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  icone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  nomeExibicao?: string;
}

export class AtualizarCategoriasDto {
  @IsArray({ message: 'Categorias deve ser um array' })
  @ValidateNested({ each: true })
  @Type(() => ItemAtualizarCategoriaDto)
  categorias: ItemAtualizarCategoriaDto[];
}

export class ItemDestaqueHomeDto {
  @IsUUID('4', { message: 'ID de perfil de fornecedor inválido' })
  perfilFornecedorId: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  ordem?: number;

  @IsOptional()
  @IsBoolean()
  ativo?: boolean;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  validoAte?: Date;
}

export class AtualizarDestaquesHomeDto {
  @IsArray({ message: 'Destaques deve ser um array' })
  @ValidateNested({ each: true })
  @Type(() => ItemDestaqueHomeDto)
  destaques: ItemDestaqueHomeDto[];
}
