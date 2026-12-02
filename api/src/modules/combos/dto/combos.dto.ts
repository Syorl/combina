import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';

const aparar = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** Item do próprio fornecedor no combo: um serviço OU um pacote (a API confere que é dele e está ativo). */
export class ItemComboDto {
  @IsOptional()
  @IsUUID('4')
  servicoId?: string;

  @IsOptional()
  @IsUUID('4')
  pacoteId?: string;
}

export class CriarComboDto extends ItemComboDto {
  @Transform(aparar)
  @IsString()
  @Length(3, 80, { message: 'O nome do combo deve ter de 3 a 80 caracteres.' })
  nome!: string;

  @Transform(aparar)
  @IsString()
  @Length(10, 600, { message: 'A descrição deve ter de 10 a 600 caracteres.' })
  descricao!: string;

  @Type(() => Number)
  @IsInt({ message: 'O desconto deve ser um número inteiro.' })
  @Min(5, { message: 'O desconto do combo vai de 5% a 20%.' })
  @Max(20, { message: 'O desconto do combo vai de 5% a 20%.' })
  descontoPercentual!: number;

  @IsArray()
  @ArrayMinSize(1, { message: 'Convide 1 ou 2 parceiros.' })
  @ArrayMaxSize(2, { message: 'Convide 1 ou 2 parceiros.' })
  @IsUUID('4', { each: true })
  parceiros!: string[];

  @IsOptional()
  @IsUUID('4')
  capaFotoId?: string;
}

export class AtualizarComboDto {
  @IsOptional()
  @Transform(aparar)
  @IsString()
  @Length(3, 80)
  nome?: string;

  @IsOptional()
  @Transform(aparar)
  @IsString()
  @Length(10, 600)
  descricao?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(20)
  descontoPercentual?: number;

  @IsOptional()
  @IsUUID('4')
  capaFotoId?: string;
}

export class ConvidarParceiroDto {
  @IsUUID('4')
  perfilFornecedorId!: string;
}

export class SolicitarComboDto {
  @IsUUID('4')
  eventoId!: string;

  @Transform(aparar)
  @IsString()
  @Length(5, 3000)
  mensagem!: string;

  @IsOptional()
  @IsBoolean()
  anexarMoodboard?: boolean;
}

export class FiltroCombosDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  municipioId?: number;

  @IsOptional()
  @IsUUID('4')
  fornecedorId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  limite?: number;
}
