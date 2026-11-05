import { IsOptional, IsString } from 'class-validator';

export class FiltroRelatorioDto {
  @IsOptional()
  @IsString()
  periodo?: string; // '7d' | '30d' | '90d' | '12m' | 'todos'
}
