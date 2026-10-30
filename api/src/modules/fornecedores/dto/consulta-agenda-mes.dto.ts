import { IsNotEmpty, IsString, Matches } from 'class-validator';

export class ConsultaAgendaMesDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^\d{4}-\d{2}$/, { message: 'O mês deve estar no formato YYYY-MM' })
  mes!: string;
}
