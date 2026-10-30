import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';

export enum TipoFilaAdmin {
  DENUNCIA = 'DENUNCIA',
  OCORRENCIA = 'OCORRENCIA',
  VERIFICACAO = 'VERIFICACAO',
  FORNECEDOR_PENDENTE = 'FORNECEDOR_PENDENTE',
}

export enum PrioridadeFilaAdmin {
  ALTA = 'ALTA',
  MEDIA = 'MEDIA',
  BAIXA = 'BAIXA',
}

export class FiltroFilaAdminDto {
  @IsOptional()
  @IsEnum(TipoFilaAdmin)
  tipo?: TipoFilaAdmin;

  @IsOptional()
  @IsEnum(PrioridadeFilaAdmin)
  prioridade?: PrioridadeFilaAdmin;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pagina?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limite?: number = 20;
}
