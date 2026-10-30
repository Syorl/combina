import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';

export class CriarPropostaDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  valor: number;

  @Type(() => Number)
  @IsInt({ message: 'O percentual de sinal deve ser um número inteiro' })
  @Min(30, { message: 'O percentual de sinal deve ser de no mínimo 30%' })
  @Max(50, { message: 'O percentual de sinal deve ser de no máximo 50%' })
  @IsOptional()
  percentualSinal?: number;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(5, 3000)
  descricao: string;

  @IsDateString()
  validaAte: string;
}
