import { IsBoolean, IsOptional } from 'class-validator';

export class ConfirmarMudancaDataDto {
  @IsOptional()
  @IsBoolean({ message: 'aceitaCustoExtra deve ser um booleano' })
  aceitaCustoExtra?: boolean;

  @IsOptional()
  @IsBoolean({ message: 'cancelarIndisponiveis deve ser um booleano' })
  cancelarIndisponiveis?: boolean;
}
