import { IsOptional, IsUUID } from 'class-validator';
import { PaginacaoDto } from '../../../shared/dto/paginacao.dto';

export class FiltroFavoritosDto extends PaginacaoDto {
  @IsOptional()
  @IsUUID('4', { message: 'eventoId deve ser um UUID válido.' })
  eventoId?: string;
}
