import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export const CATEGORIAS_AGORA_PERMITIDAS = [
  'COMIDA',
  'BEBIDA',
  'GELO_CARVAO',
  'DOCES_BOLO',
  'SOM_LUZ',
  'RESERVA_BAR',
  'UTILIDADES',
  'OUTROS',
] as const;

export class FiltroComplementosAgoraDto {
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString({ message: 'A categoria deve ser um texto válido.' })
  @MaxLength(32, { message: 'A categoria deve ter no máximo 32 caracteres.' })
  @IsIn(CATEGORIAS_AGORA_PERMITIDAS, { message: 'Categoria inválida.' })
  categoria?: string;

  @IsOptional()
  @IsUUID('4', { message: 'O ID do fornecedor deve ser um UUID válido.' })
  fornecedorId?: string;

  @IsOptional()
  @IsUUID('4', { message: 'O ID do bairro deve ser um UUID válido.' })
  bairroId?: string;
}
