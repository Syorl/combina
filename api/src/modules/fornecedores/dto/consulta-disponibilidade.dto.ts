import { IsISO8601, IsOptional, IsString, Matches } from 'class-validator';

export class ConsultaDisponibilidadeDto {
  @IsOptional()
  @IsISO8601()
  data?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}$/, { message: 'mes deve estar no formato YYYY-MM' })
  mes?: string;
}
