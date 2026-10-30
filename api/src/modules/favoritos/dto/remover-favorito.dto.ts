import { IsOptional, IsUUID } from 'class-validator';

export class RemoverFavoritoDto {
  @IsOptional()
  @IsUUID('4', { message: 'eventoId deve ser um UUID válido.' })
  eventoId?: string;
}
