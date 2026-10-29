import { IsEnum, IsOptional } from 'class-validator';
import { StatusAprovacaoFornecedor } from '../../../generated/prisma/client';
import { PaginacaoDto } from '../../../shared/dto/paginacao.dto';

export class FiltroAdminFornecedoresDto extends PaginacaoDto {
  @IsOptional()
  @IsEnum(StatusAprovacaoFornecedor)
  status?: StatusAprovacaoFornecedor = StatusAprovacaoFornecedor.PENDENTE;
}
