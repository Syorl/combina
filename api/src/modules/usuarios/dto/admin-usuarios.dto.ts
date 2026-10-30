import { Transform } from 'class-transformer';
import { IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { PaginacaoDto } from '../../../shared/dto/paginacao.dto';

export class FiltroUsuariosDto extends PaginacaoDto {
  /** Busca por nome ou e-mail (contém, sem diferenciar maiúsculas). */
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(120)
  busca?: string;
}

export class BloquearUsuarioDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(3, 500)
  motivo: string;
}
