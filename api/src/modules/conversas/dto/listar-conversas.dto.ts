import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export type FiltroTipoConversa = 'todas' | 'nao-lidas' | 'arquivadas';

export class ListarConversasDto {
  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsString()
  busca?: string;

  @IsOptional()
  @IsIn(['todas', 'nao-lidas', 'arquivadas'])
  filtro?: FiltroTipoConversa = 'todas';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limite?: number = 20;
}
