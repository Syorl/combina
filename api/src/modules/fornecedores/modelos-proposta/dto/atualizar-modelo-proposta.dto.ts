import { Type } from 'class-transformer';
import {
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class AtualizarModeloPropostaDto {
  @IsOptional()
  @IsString({ message: 'O nome do modelo deve ser um texto.' })
  @MinLength(1, { message: 'O nome deve ter pelo menos 1 caractere.' })
  @MaxLength(80, { message: 'O nome deve ter no máximo 80 caracteres.' })
  nome?: string;

  @IsOptional()
  @IsString({ message: 'Os itens inclusos devem ser um texto.' })
  @MinLength(1, { message: 'Descreva os itens inclusos do modelo.' })
  itensInclusos?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'O valor base deve ser numérico com até 2 casas decimais.' })
  @IsPositive({ message: 'O valor base deve ser positivo.' })
  valorBase?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'O percentual de sinal deve ser um número inteiro.' })
  @Min(10, { message: 'O sinal mínimo é de 10%.' })
  @Max(100, { message: 'O sinal máximo é de 100%.' })
  percentualSinal?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'A validade em dias deve ser um número inteiro.' })
  @Min(1, { message: 'A validade mínima é de 1 dia.' })
  @Max(90, { message: 'A validade máxima é de 90 dias.' })
  validadeDias?: number;

  @IsOptional()
  @IsString({ message: 'As observações devem ser um texto.' })
  @MaxLength(1000, { message: 'As observações podem ter no máximo 1000 caracteres.' })
  observacoes?: string;
}
