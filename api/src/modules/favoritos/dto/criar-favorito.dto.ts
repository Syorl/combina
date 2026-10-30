import { IsOptional, IsUUID } from 'class-validator';

export class CriarFavoritoDto {
  @IsOptional()
  @IsUUID('4', { message: 'eventoId deve ser um UUID válido.' })
  eventoId?: string;
}
