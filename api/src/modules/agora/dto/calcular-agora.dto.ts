import { Type } from 'class-transformer';
import { IsInt, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class CalcularAgoraDto {
  @Type(() => Number)
  @IsInt({ message: 'A quantidade de pessoas deve ser um número inteiro.' })
  @Min(1, { message: 'O número de pessoas deve ser pelo menos 1.' })
  @Max(500, { message: 'O número de pessoas deve ser no máximo 500.' })
  pessoas!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'A duração em horas deve ser um número.' })
  @Min(1, { message: 'A duração deve ser de pelo menos 1 hora.' })
  @Max(24, { message: 'A duração deve ser de no máximo 24 horas.' })
  horas?: number;

  @IsOptional()
  @IsString({ message: 'O identificador do combo deve ser um texto.' })
  combo?: string;
}
