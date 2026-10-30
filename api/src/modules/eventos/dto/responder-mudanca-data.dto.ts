import { Type } from 'class-transformer';
import { IsEnum, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';
import { SituacaoRespostaMudancaData } from '../../../generated/prisma/client';

export class ResponderMudancaDataDto {
  @IsEnum(SituacaoRespostaMudancaData, {
    message: 'A situação deve ser DISPONIVEL, DISPONIVEL_COM_CUSTO ou INDISPONIVEL',
  })
  situacao: SituacaoRespostaMudancaData;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'O custo adicional deve ser um valor numérico válido' })
  @Min(0, { message: 'O custo adicional não pode ser negativo' })
  custoAdicional?: number;

  @IsOptional()
  @IsString({ message: 'A observação deve ser um texto' })
  @MaxLength(1000, { message: 'A observação deve ter no máximo 1000 caracteres' })
  observacao?: string;
}
