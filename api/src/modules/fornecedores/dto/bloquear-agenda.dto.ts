import { IsISO8601, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

export class BloquearAgendaDto {
  @IsISO8601()
  @IsNotEmpty({ message: 'A data de início é obrigatória' })
  dataInicio!: string;

  @IsISO8601()
  @IsOptional()
  dataFim?: string;

  @IsString()
  @IsOptional()
  @MaxLength(255, { message: 'O motivo deve ter no máximo 255 caracteres' })
  motivo?: string;
}
