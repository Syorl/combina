import { IsOptional, IsString } from 'class-validator';
import { PaginacaoDto } from '../../../shared/dto/paginacao.dto';

export class FiltroMovimentosDto extends PaginacaoDto {
  @IsOptional()
  @IsString()
  tipo?: string; // 'SINAL' | 'SALDO' | 'REPASSE' | 'REEMBOLSO' | 'CREDITO'

  @IsOptional()
  @IsString()
  status?: string; // 'PAGO' | 'EM_CUSTODIA' | 'REPASSADO' | 'REEMBOLSADO' | 'PENDENTE'

  @IsOptional()
  @IsString()
  periodo?: string; // '7d' | '30d' | '90d' | '12m'

  @IsOptional()
  @IsString()
  busca?: string;
}
