import { IsOptional, IsString } from 'class-validator';

export class FiltroPeriodoDto {
  @IsOptional()
  @IsString()
  periodo?: string; // '7d' | '30d' | '90d' | '12m' | dias
}
