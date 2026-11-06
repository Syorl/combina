import { IsEnum } from 'class-validator';
import { EtapaDiaD } from '../../../generated/prisma/client';

export class AtualizarStatusDiaDDto {
  @IsEnum(EtapaDiaD, {
    message: 'Etapa deve ser uma de: A_CAMINHO, CHEGOU, MONTANDO, PRONTO, FINALIZADO',
  })
  etapa!: EtapaDiaD;
}
