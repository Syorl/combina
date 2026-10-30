import { IsEnum, IsOptional } from 'class-validator';
import { StatusTarefa } from '../../../generated/prisma/client';

export class FiltroTarefasDto {
  @IsOptional()
  @IsEnum(StatusTarefa)
  status?: StatusTarefa;
}
