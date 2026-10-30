import { Transform } from 'class-transformer';
import { IsBoolean, IsOptional } from 'class-validator';
import { PaginacaoDto } from '../../../shared/dto/paginacao.dto';

export class FiltroNotificacoesDto extends PaginacaoDto {
  @IsOptional()
  @Transform(({ value }) => {
    if (value === 'true' || value === true || value === 1 || value === '1') return true;
    if (value === 'false' || value === false || value === 0 || value === '0') return false;
    return value;
  })
  @IsBoolean({ message: 'naoLidas deve ser um booleano' })
  naoLidas?: boolean;
}
