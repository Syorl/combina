import { IsOptional, IsString } from 'class-validator';

export class FiltroAgendaAdminDto {
  @IsOptional()
  @IsString()
  de?: string; // Data ISO ou YYYY-MM-DD

  @IsOptional()
  @IsString()
  ate?: string; // Data ISO ou YYYY-MM-DD
}
