import { Transform } from 'class-transformer';
import { IsEnum, IsString, Length } from 'class-validator';

export enum AcaoModeracao {
  OCULTAR = 'OCULTAR',
  MANTER = 'MANTER',
  ADVERTIR = 'ADVERTIR',
  SUSPENDER_FORNECEDOR = 'SUSPENDER_FORNECEDOR',
  ARQUIVAR = 'ARQUIVAR',
}

export class DecidirDenunciaDto {
  @IsEnum(AcaoModeracao)
  acao: AcaoModeracao;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(1, 1000)
  decisao: string;
}
