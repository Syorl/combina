import { IsEnum, IsNotEmpty, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { TipoOcorrencia } from '../../../generated/prisma/client';

export class CriarOcorrenciaDto {
  @IsEnum(TipoOcorrencia, {
    message: 'Tipo de ocorrência inválido. Valores aceitos: ATRASO, NAO_COMPARECEU, SERVICO_INCOMPLETO, QUALIDADE_DIVERGENTE, COBRANCA_INDEVIDA, OUTRO',
  })
  tipo: TipoOcorrencia;

  @IsNotEmpty({ message: 'A descrição da ocorrência é obrigatória' })
  @IsString({ message: 'A descrição deve ser um texto' })
  @Length(10, 600, { message: 'A descrição deve ter entre 10 e 600 caracteres' })
  descricao: string;

  @IsOptional()
  @IsString({ message: 'As evidências devem ser um texto' })
  @MaxLength(2000, { message: 'As evidências em texto devem ter no máximo 2000 caracteres' })
  evidenciasTexto?: string;
}
