import { IsEnum, IsOptional, IsString } from 'class-validator';
import { StatusContratacao } from '../../../generated/prisma/client';
import { PaginacaoDto } from '../../../shared/dto/paginacao.dto';

export class FiltroContratacoesAdminDto extends PaginacaoDto {
  @IsOptional()
  @IsEnum(StatusContratacao)
  status?: StatusContratacao;

  @IsOptional()
  @IsString()
  risco?: string; // 'QUALQUER_RISCO' | 'SALDO_VENCIDO' | 'EVENTO_PROXIMO_PENDENTE' | 'OCORRENCIA_ABERTA' | 'MUDANCA_DATA_PENDENTE' | 'FORNECEDOR_SUSPENSO'

  @IsOptional()
  @IsString()
  periodo?: string; // '7d' | '30d' | '90d' | '12m'

  @IsOptional()
  @IsString()
  busca?: string;
}
