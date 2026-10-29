import { IsOptional, IsUUID } from 'class-validator';
import { PaginacaoDto } from '../../../shared/dto/paginacao.dto';

export class FiltroSolicitacoesEnviadasDto extends PaginacaoDto {
  @IsOptional()
  @IsUUID('4')
  eventoId?: string;
}
