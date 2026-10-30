import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsNotEmpty, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { DecisaoOcorrencia } from '../../../generated/prisma/client';

export class DecidirOcorrenciaDto {
  @IsEnum(DecisaoOcorrencia, {
    message: 'Decisão inválida. Valores aceitos: LIBERAR_FORNECEDOR, REEMBOLSO_INTEGRAL, ACORDO_PARCIAL',
  })
  decisao: DecisaoOcorrencia;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'O percentual de reembolso deve ser um número inteiro' })
  @Min(1, { message: 'O percentual de reembolso deve ser de no mínimo 1%' })
  @Max(99, { message: 'O percentual de reembolso deve ser de no máximo 99%' })
  percentualReembolso?: number;

  @IsNotEmpty({ message: 'A justificativa da decisão é obrigatória' })
  @IsString({ message: 'A justificativa deve ser um texto' })
  @Length(5, 1000, { message: 'A justificativa deve ter entre 5 e 1000 caracteres' })
  justificativa: string;
}
