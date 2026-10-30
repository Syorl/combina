import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { StatusVerificacao } from '../../../generated/prisma/client';

export class DecidirVerificacaoDto {
  @IsEnum(StatusVerificacao)
  @IsNotEmpty()
  status: StatusVerificacao;

  @IsOptional()
  @IsString()
  motivoRejeicao?: string;
}
