import { IsISO8601, IsNotEmpty } from 'class-validator';

export class ConsultaDisponibilidadeDto {
  @IsISO8601()
  @IsNotEmpty({ message: 'A data da consulta é obrigatória' })
  data!: string;
}
