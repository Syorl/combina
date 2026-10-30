import { IsDateString, IsNotEmpty } from 'class-validator';

export class SolicitarMudancaDataDto {
  @IsNotEmpty({ message: 'A nova data proposta é obrigatória' })
  @IsDateString({}, { message: 'A nova data proposta deve ser uma data válida' })
  novaData: string;
}
