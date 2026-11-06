import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID } from 'class-validator';

export class ListarOfertasFiltroDto {
  @IsOptional()
  @IsUUID('all', { message: 'O bairroId deve ser um UUID válido.' })
  bairroId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'O municipioId deve ser um número inteiro.' })
  municipioId?: number;
}
