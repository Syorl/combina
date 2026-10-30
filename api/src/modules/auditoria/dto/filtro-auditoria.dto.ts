import { IsDateString, IsEnum, IsOptional, IsUUID } from 'class-validator';
import { AcaoAuditoria } from '../../../generated/prisma/client';
import { PaginacaoDto } from '../../../shared/dto/paginacao.dto';

export class FiltroAuditoriaDto extends PaginacaoDto {
  @IsOptional()
  @IsEnum(AcaoAuditoria)
  acao?: AcaoAuditoria;

  @IsOptional()
  @IsUUID('4')
  atorId?: string;

  /** Início do período (inclusive), ISO 8601. */
  @IsOptional()
  @IsDateString()
  de?: string;

  /** Fim do período (inclusive), ISO 8601. */
  @IsOptional()
  @IsDateString()
  ate?: string;
}
