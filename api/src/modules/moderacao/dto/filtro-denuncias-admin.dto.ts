import { IsEnum, IsOptional } from 'class-validator';
import { AlvoDenuncia, StatusDenuncia } from '../../../generated/prisma/client';
import { PaginacaoDto } from '../../../shared/dto/paginacao.dto';

export class FiltroDenunciasAdminDto extends PaginacaoDto {
  @IsOptional()
  @IsEnum(StatusDenuncia)
  status?: StatusDenuncia;

  @IsOptional()
  @IsEnum(AlvoDenuncia)
  alvo?: AlvoDenuncia;
}
