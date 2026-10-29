import { Transform, Type } from 'class-transformer';
import { IsDateString, IsNumber, IsString, Length, MaxLength, Min } from 'class-validator';

export class CriarPropostaDto {
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  valor: number;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(5, 3000)
  descricao: string;

  @IsDateString()
  validaAte: string;
}
